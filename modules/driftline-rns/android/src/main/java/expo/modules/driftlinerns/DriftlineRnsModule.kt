package expo.modules.driftlinerns

import com.chaquo.python.PyObject
import com.chaquo.python.Python
import com.chaquo.python.android.AndroidPlatform
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import java.util.concurrent.Executors

class DriftlineRnsModule : Module() {
  private val executor = Executors.newSingleThreadExecutor { runnable ->
    Thread(runnable, "driftline-rns-python")
  }

  private fun pythonModule(): PyObject {
    val context = appContext.reactContext
      ?: throw IllegalStateException("Android context is unavailable")
    if (!Python.isStarted()) {
      Python.start(AndroidPlatform(context.applicationContext))
    }
    return Python.getInstance().getModule("driftline_rns")
  }

  private fun <T> callPython(block: (PyObject) -> T): T =
    executor.submit<T> { block(pythonModule()) }.get()

  override fun definition() = ModuleDefinition {
    Name("DriftlineRns")

    AsyncFunction("start") { storagePath: String, displayName: String ->
      callPython { module ->
        module.callAttr("start", storagePath, displayName).toJava(String::class.java)
      }
    }

    AsyncFunction("address") {
      callPython { module ->
        module.callAttr("address").toJava(String::class.java)
      }
    }

    AsyncFunction("send") { messageId: String, body: String, address: String, senderName: String ->
      callPython { module ->
        module.callAttr("send", messageId, body, address, senderName)
        Unit
      }
    }

    AsyncFunction("configureNetwork") { config: Map<String, Any?> ->
      val tcpEnabled = config["tcpEnabled"] as? Boolean ?: false
      val tcpHost = config["tcpHost"] as? String ?: ""
      val tcpPort = (config["tcpPort"] as? Number)?.toInt() ?: 0
      val propagationNode = config["propagationNode"] as? String ?: ""
      callPython { module ->
        module.callAttr("configure_network", tcpEnabled, tcpHost, tcpPort, propagationNode)
        Unit
      }
    }

    AsyncFunction("drainEvents") {
      val raw = callPython { module ->
        module.callAttr("drain_events").toJava(String::class.java)
      }
      val array = JSONArray(raw)
      val events = ArrayList<Map<String, Any?>>()
      for (index in 0 until array.length()) {
        val item = array.getJSONObject(index)
        val event = HashMap<String, Any?>()
        val keys = item.keys()
        while (keys.hasNext()) {
          val key = keys.next()
          event[key] = item.opt(key)
        }
        events.add(event)
      }
      events
    }

    AsyncFunction("stop") {
      callPython { module ->
        module.callAttr("stop")
        Unit
      }
    }

    AsyncFunction("reset") {
      callPython { module ->
        module.callAttr("reset")
        Unit
      }
    }

    OnDestroy {
      executor.shutdownNow()
    }
  }
}
