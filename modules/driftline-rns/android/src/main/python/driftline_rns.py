import hashlib
import json
import os
import queue
import re
import shutil
import socket
import threading
import time

try:
    from java.net import NetworkInterface

    if not hasattr(socket, "if_nametoindex"):
        def _if_nametoindex(interface_name):
            network_interface = NetworkInterface.getByName(interface_name)
            if network_interface is None:
                raise OSError("No network interface named " + str(interface_name))
            return int(network_interface.getIndex())
        socket.if_nametoindex = _if_nametoindex

    if not hasattr(socket, "if_indextoname"):
        def _if_indextoname(index):
            interfaces = NetworkInterface.getNetworkInterfaces()
            while interfaces.hasMoreElements():
                network_interface = interfaces.nextElement()
                if int(network_interface.getIndex()) == int(index):
                    return str(network_interface.getName())
            raise OSError("No network interface with index " + str(index))
        socket.if_indextoname = _if_indextoname
except ImportError:
    pass

import LXMF
import RNS


def _fast_loop_hash(workblock, target, size, stop_check, progress=None, max_rounds=0, fh=None):
    # Same search as RNS.Stamps._loop_hash, but avoids a random syscall and an
    # integer conversion per round, which dominate on phone CPUs.
    if target >= 1 << 256:
        return os.urandom(size), 0, True
    target_bytes = target.to_bytes(32, "big")
    base = hashlib.sha256(workblock)
    counter_size = min(size, 8)
    counter_limit = 1 << (8 * counter_size)
    prefix = os.urandom(size - counter_size)
    counter = int.from_bytes(os.urandom(counter_size), "big")
    rounds = 0
    pstamp = b""
    while True:
        for _ in range(RNS.Stamps.STOP_CHECK_INTERVAL):
            pstamp = prefix + counter.to_bytes(counter_size, "big")
            digest = base.copy()
            digest.update(pstamp)
            if digest.digest() <= target_bytes:
                return pstamp, rounds, True
            counter += 1
            if counter == counter_limit:
                prefix = os.urandom(size - counter_size)
                counter = 0
            rounds += 1
            if max_rounds and rounds >= max_rounds:
                return pstamp, rounds, False
        if progress is not None and rounds % 250000 < RNS.Stamps.STOP_CHECK_INTERVAL:
            progress(rounds)
        if stop_check():
            return pstamp, rounds, False


# RNS 1.6.2+ transport nodes drop unstamped announces, path requests and link
# requests. Its Android stamp workers rely on forked multiprocessing, which is
# unavailable inside the app process, so all stamp work runs single-threaded.
if RNS.vendor.platformutils.is_android():
    RNS.Stamps._loop_hash = _fast_loop_hash
    RNS.Stamps.job_android = RNS.Stamps.job_simple

ADDRESS_RE = re.compile(r"^[0-9a-f]{32}$")

_lock = threading.RLock()
_events = queue.Queue()
_router = None
_source = None
_identity = None
_storage_dir = None
_announce_stop = threading.Event()
_announce_request = threading.Event()
_announce_thread = None
_running = False
_tcp_interface = None
_tcp_applied = None
_tcp_enabled = False
_tcp_host = ""
_tcp_port = 0
_tcp_status = ("off", "")
_tcp_status_stop = threading.Event()
_tcp_status_thread = None
_propagation_node = ""
_sync_stop = threading.Event()
_sync_thread = None
TCP_INTERFACE_NAME = "Driftline TCP"
# Transport nodes stop relaying a destination that announces more than about
# once per hour (RNS announce_rate_target 3600 s, grace 5), so stay above it.
ANNOUNCE_INTERVAL = 65 * 60
ANNOUNCE_DEBOUNCE = 3


def _write_config(config_dir):
    os.makedirs(config_dir, exist_ok=True)
    path = os.path.join(config_dir, "config")
    if not os.path.isfile(path):
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(
                "[reticulum]\n"
                "  enable_transport = No\n"
                "  share_instance = No\n"
                "  discover_interfaces = No\n"
                "  loglevel = 3\n\n"
                "[interfaces]\n"
                "  [[Wi-Fi]]\n"
                "    type = AutoInterface\n"
                "    enabled = Yes\n"
            )


def _emit(kind, **fields):
    payload = {"kind": kind}
    payload.update(fields)
    with _lock:
        _events.put(json.dumps(payload))


def _safe_synthesize_interface(original):
    def synthesize(instance, config, name, *args, **kwargs):
        try:
            return original(instance, config, name, *args, **kwargs)
        except Exception as exc:
            message = "Interface " + str(name) + " could not start: " + str(exc)
            _emit("network", state="error", message=message)
            return None
    return synthesize


if not getattr(RNS.panic, "_driftline_safe", False):
    def _driftline_panic():
        raise RuntimeError("Reticulum requested an immediate exit")
    _driftline_panic._driftline_safe = True
    RNS.panic = _driftline_panic


if not getattr(RNS.Reticulum._synthesize_interface, "_driftline_safe", False):
    _patched_synthesize_interface = _safe_synthesize_interface(RNS.Reticulum._synthesize_interface)
    _patched_synthesize_interface._driftline_safe = True
    RNS.Reticulum._synthesize_interface = _patched_synthesize_interface


def drain_events():
    items = []
    while True:
        try:
            items.append(_events.get_nowait())
        except queue.Empty:
            break
    return json.dumps([json.loads(item) for item in items])


def _request_announce():
    _announce_request.set()


def _announce_loop():
    stop = _announce_stop
    while not stop.is_set():
        _announce_request.wait(ANNOUNCE_INTERVAL)
        if stop.wait(ANNOUNCE_DEBOUNCE):
            break
        _announce_request.clear()
        with _lock:
            router = _router
            source = _source
        if router is not None and source is not None:
            try:
                router.announce(source.hash)
            except Exception as exc:
                _emit("error", message=str(exc))


def _incoming(message):
    try:
        fields = message.fields or {}
        _emit(
            "message",
            address=message.source_hash.hex(),
            body=message.content_as_string(),
            name=str(fields.get("sender_name") or ""),
            remoteId=str(fields.get("driftline_id") or ""),
        )
    except Exception as exc:
        _emit("error", message=str(exc))


def _normalize_node(value):
    node = str(value or "").strip().lower()
    for prefix in ("lxmf:", "rns://"):
        if node.startswith(prefix):
            node = node[len(prefix):]
    return node if ADDRESS_RE.match(node) else ""


def _patch_tcp_client(interface_class):
    if getattr(interface_class, "_driftline_connect_patched", False):
        return
    original_connect = interface_class.connect

    def connect(self, initial=False):
        try:
            return original_connect(self, initial)
        finally:
            if not getattr(self, "online", False):
                sock = getattr(self, "socket", None)
                if sock is not None:
                    try:
                        sock.close()
                    except Exception:
                        pass
                    self.socket = None

    interface_class.connect = connect
    interface_class._driftline_connect_patched = True


def _set_tcp_status(state, message=""):
    global _tcp_status
    status = (state, str(message or ""))
    with _lock:
        if _tcp_status == status:
            return
        _tcp_status = status
    _emit("network", state=state, message=status[1])
    if state == "connected":
        # Each (re)connection is a new link at the hub, so the route to this
        # device has to be announced again before others can reach it.
        _request_announce()


def _detach_tcp_interface():
    global _tcp_interface
    interface = _tcp_interface
    _tcp_interface = None
    _set_tcp_status("off")
    reticulum = RNS.Reticulum.get_instance()
    if interface is None or reticulum is None:
        return
    try:
        reticulum.detach_interface(TCP_INTERFACE_NAME)
    except Exception as exc:
        _emit("error", message=str(exc))


def _apply_tcp_interface(enabled, host, port):
    global _tcp_interface, _tcp_applied
    if enabled and _tcp_interface is not None and _tcp_applied == (host, port):
        return
    _detach_tcp_interface()
    _tcp_applied = None
    if not enabled or not host or not port:
        return
    reticulum = RNS.Reticulum.get_instance()
    if reticulum is None:
        _set_tcp_status("error", "Reticulum is not ready yet.")
        return
    try:
        from RNS.Interfaces.TCPInterface import TCPClientInterface
        _patch_tcp_client(TCPClientInterface)
        config = {
            "name": TCP_INTERFACE_NAME,
            "target_host": host,
            "target_port": int(port),
            "enabled": True,
        }
        interface = TCPClientInterface(RNS.Transport, config)
        reticulum._add_interface(interface)
        _tcp_interface = interface
        _tcp_applied = (host, port)
        if getattr(interface, "online", False):
            _set_tcp_status("connected")
        elif getattr(interface, "never_connected", False):
            _set_tcp_status("error", "Cannot reach the hub. Reticulum will retry.")
        else:
            _set_tcp_status("connecting")
    except Exception as exc:
        _set_tcp_status("error", str(exc) or "Could not start the TCP interface.")


def _apply_propagation_node(node):
    global _propagation_node
    _propagation_node = node
    with _lock:
        router = _router
        identity = _identity
    if router is None:
        return
    try:
        if node:
            node_hash = bytes.fromhex(node)
            router.set_outbound_propagation_node(node_hash)
            RNS.Transport.request_path(node_hash)
            if identity is not None:
                router.request_messages_from_propagation_node(identity)
        else:
            router.outbound_propagation_node = None
            link = router.outbound_propagation_link
            if link is not None:
                try:
                    link.teardown()
                except Exception:
                    pass
                router.outbound_propagation_link = None
    except Exception as exc:
        _emit("error", message=str(exc))


def _sync_loop():
    stop = _sync_stop
    while not stop.is_set():
        with _lock:
            router = _router
            node = _propagation_node
            identity = _identity
        if router is not None and node and identity is not None:
            try:
                router.request_messages_from_propagation_node(identity)
            except Exception as exc:
                _emit("error", message=str(exc))
        stop.wait(300)


def _tcp_status_loop():
    stop = _tcp_status_stop
    while not stop.is_set():
        with _lock:
            interface = _tcp_interface
        if interface is None:
            _set_tcp_status("off")
        elif getattr(interface, "online", False):
            _set_tcp_status("connected")
        elif getattr(interface, "never_connected", False):
            _set_tcp_status("error", "Cannot reach the hub. Reticulum will retry.")
        else:
            _set_tcp_status("connecting")
        stop.wait(5)


def configure_network(tcp_enabled, tcp_host, tcp_port, propagation_node):
    global _tcp_enabled, _tcp_host, _tcp_port
    try:
        port = int(tcp_port)
    except (TypeError, ValueError):
        port = 0
    _tcp_enabled = bool(tcp_enabled)
    _tcp_host = str(tcp_host or "").strip()
    _tcp_port = port
    _apply_tcp_interface(_tcp_enabled, _tcp_host, _tcp_port)
    _apply_propagation_node(_normalize_node(propagation_node))
    return True


def start(storage_path, display_name):
    global _router, _source, _identity, _storage_dir, _announce_stop, _announce_thread, _sync_stop, _sync_thread, _tcp_status_stop, _tcp_status_thread, _running
    with _lock:
        _storage_dir = storage_path or os.path.join(os.environ.get("HOME", "/tmp"), "driftline-rns")
        os.makedirs(_storage_dir, exist_ok=True)
        rns_dir = os.path.join(_storage_dir, "rns")
        lxmf_dir = os.path.join(_storage_dir, "lxmf")
        _write_config(rns_dir)
        os.makedirs(lxmf_dir, exist_ok=True)
        if RNS.Reticulum.get_instance() is None:
            RNS.Reticulum(configdir=rns_dir)
        if _router is None:
            identity_path = os.path.join(_storage_dir, "identity")
            identity = RNS.Identity.from_file(identity_path) if os.path.isfile(identity_path) else None
            if identity is None:
                identity = RNS.Identity()
                identity.to_file(identity_path)
            _identity = identity
            _router = LXMF.LXMRouter(storagepath=lxmf_dir, enforce_stamps=False, autopeer=False)
            _router.register_delivery_callback(_incoming)
            _source = _router.register_delivery_identity(
                _identity,
                display_name=display_name or "Driftline",
                stamp_cost=8,
            )
        if _announce_thread is not None and _announce_thread.is_alive():
            _announce_stop.set()
        if _sync_thread is not None and _sync_thread.is_alive():
            _sync_stop.set()
        if _tcp_status_thread is not None and _tcp_status_thread.is_alive():
            _tcp_status_stop.set()
        _announce_stop = threading.Event()
        _sync_stop = threading.Event()
        _tcp_status_stop = threading.Event()
        _announce_thread = threading.Thread(target=_announce_loop, daemon=True)
        _sync_thread = threading.Thread(target=_sync_loop, daemon=True)
        _tcp_status_thread = threading.Thread(target=_tcp_status_loop, daemon=True)
        _announce_thread.start()
        _sync_thread.start()
        _tcp_status_thread.start()
        _apply_tcp_interface(_tcp_enabled, _tcp_host, _tcp_port)
        _apply_propagation_node(_propagation_node)
        _request_announce()
        _running = True
        return _source.hash.hex()


def address():
    with _lock:
        return _source.hash.hex() if _source is not None else ""


def _destination_for(destination_hash, identity):
    if identity is not None:
        return RNS.Destination(
            identity,
            RNS.Destination.OUT,
            RNS.Destination.SINGLE,
            "lxmf",
            "delivery",
        )
    destination = RNS.Destination(
        None,
        RNS.Destination.OUT,
        RNS.Destination.PLAIN,
        "lxmf",
        "delivery",
    )
    destination.hash = destination_hash
    destination.hexhash = destination_hash.hex()
    return destination


def _dispatch_message(message_id, body, sender_name, destination_hash, identity, method):
    try:
        with _lock:
            router = _router
            source = _source
        if router is None or source is None:
            _emit("status", id=message_id, status="failed")
            return
        destination = _destination_for(destination_hash, identity)
        message = LXMF.LXMessage(
            destination,
            source,
            body,
            "",
            fields={"driftline_id": message_id, "sender_name": sender_name},
            desired_method=method,
            include_ticket=True,
        )
        # LXMF also fires this callback once a propagation node has stored the
        # message, which only means it is on its way, not that it arrived.
        message.register_delivery_callback(
            lambda sent: _emit(
                "status",
                id=message_id,
                status="delivered" if sent.state == LXMF.LXMessage.DELIVERED else "sent",
            )
        )
        message.register_failed_callback(lambda failed: _on_send_failed(failed, message_id))
        router.handle_outbound(message)
        _emit("status", id=message_id, status="sent")
    except Exception as exc:
        _emit("error", message=str(exc))
        _emit("status", id=message_id, status="failed")


def _on_send_failed(message, message_id):
    with _lock:
        router = _router
        node = _propagation_node
    # Like NomadNet's try_propagation_on_fail: when direct delivery fails, for
    # example because the recipient is offline but its path is still known,
    # hand the message to the propagation node so it can be fetched later.
    if (
        router is not None
        and node
        and router.get_outbound_propagation_node() is not None
        and message.state == LXMF.LXMessage.FAILED
        and message.desired_method == LXMF.LXMessage.DIRECT
        and not getattr(message, "stamp_generation_failed", False)
    ):
        try:
            message.delivery_attempts = 0
            if hasattr(message, "next_delivery_attempt"):
                del message.next_delivery_attempt
            message.packed = None
            message.desired_method = LXMF.LXMessage.PROPAGATED
            router.handle_outbound(message)
            return
        except Exception as exc:
            _emit("error", message=str(exc))
    _emit("status", id=message_id, status="failed")


def _send_async(message_id, body, address_hex, sender_name):
    try:
        destination_hash = bytes.fromhex(address_hex)
        if not RNS.Transport.has_path(destination_hash):
            RNS.Transport.request_path(destination_hash)
            deadline = time.monotonic() + 8
            while not RNS.Transport.has_path(destination_hash) and time.monotonic() < deadline:
                time.sleep(0.25)
        identity = RNS.Identity.recall(destination_hash)
        with _lock:
            node = _propagation_node
        if identity is not None and RNS.Transport.has_path(destination_hash):
            _dispatch_message(message_id, body, sender_name, destination_hash, identity, LXMF.LXMessage.DIRECT)
            return
        if node:
            _dispatch_message(message_id, body, sender_name, destination_hash, identity, LXMF.LXMessage.PROPAGATED)
            return
        _emit("status", id=message_id, status="failed")
    except Exception as exc:
        _emit("error", message=str(exc))
        _emit("status", id=message_id, status="failed")


def send(message_id, body, address_hex, sender_name):
    if not ADDRESS_RE.match(address_hex or ""):
        _emit("status", id=message_id, status="failed")
        return
    threading.Thread(
        target=_send_async,
        args=(message_id, body, address_hex, sender_name),
        daemon=True,
    ).start()


def stop():
    global _announce_thread, _sync_thread, _tcp_status_thread, _running
    with _lock:
        _announce_stop.set()
        _announce_request.set()
        _sync_stop.set()
        _tcp_status_stop.set()
        _announce_thread = None
        _sync_thread = None
        _tcp_status_thread = None
        _running = False
    _detach_tcp_interface()
    return True


def reset():
    global _router, _source, _identity, _announce_thread, _sync_thread, _tcp_status_thread, _running
    with _lock:
        _announce_stop.set()
        _announce_request.set()
        _sync_stop.set()
        _tcp_status_stop.set()
        _router = None
        _source = None
        _identity = None
        _announce_thread = None
        _sync_thread = None
        _tcp_status_thread = None
        _running = False
        while True:
            try:
                _events.get_nowait()
            except queue.Empty:
                break
        if _storage_dir:
            identity_path = os.path.join(_storage_dir, "identity")
            if os.path.isfile(identity_path):
                os.remove(identity_path)
            shutil.rmtree(os.path.join(_storage_dir, "lxmf"), ignore_errors=True)
        if hasattr(RNS.Identity, "known_destinations"):
            RNS.Identity.known_destinations.clear()
    _detach_tcp_interface()
    return True
