const {
  withProjectBuildGradle,
  withAppBuildGradle,
  withSettingsGradle,
  withGradleProperties,
} = require("expo/config-plugins");

const CHAQUOPY_VERSION = "17.2.0";
const PYTHON_VERSION = "3.13";

function withChaquopySettings(config) {
  return withSettingsGradle(config, (config) => {
    let contents = config.modResults.contents;
    if (contents.includes("pluginManagement {") && !contents.includes("mavenCentral()")) {
      contents = contents.replace(
        "pluginManagement {",
        "pluginManagement {\n  repositories {\n    google()\n    mavenCentral()\n    gradlePluginPortal()\n  }",
      );
    }
    config.modResults.contents = contents;
    return config;
  });
}

function insertAfterBuildscript(contents, block) {
  const start = contents.indexOf("buildscript {");
  if (start === -1) return `${block}\n${contents}`;
  let depth = 0;
  for (let index = start; index < contents.length; index += 1) {
    if (contents[index] === "{") depth += 1;
    if (contents[index] === "}") {
      depth -= 1;
      if (depth === 0) {
        return `${contents.slice(0, index + 1)}\n\n${block}\n${contents.slice(index + 1)}`;
      }
    }
  }
  return contents;
}

function withChaquopyProjectGradle(config) {
  return withProjectBuildGradle(config, (config) => {
    let contents = config.modResults.contents;
    if (!contents.includes('id("com.chaquo.python")')) {
      contents = insertAfterBuildscript(
        contents,
        `plugins {\n  id("com.chaquo.python") version "${CHAQUOPY_VERSION}" apply false\n}`,
      );
    }
    config.modResults.contents = contents;
    return config;
  });
}

function withChaquopyAppGradle(config) {
  return withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;
    if (!contents.includes('apply plugin: "com.chaquo.python"')) {
      contents = contents.replace(
        'apply plugin: "com.facebook.react"',
        'apply plugin: "com.facebook.react"\napply plugin: "com.chaquo.python"',
      );
    }
    contents = contents.replace(
      "minSdkVersion rootProject.ext.minSdkVersion",
      "minSdkVersion 24",
    );
    if (!contents.includes('abiFilters "arm64-v8a", "x86_64"')) {
      contents = contents.replace(
        /(versionName\s+"[^"]+"\n)/,
        `$1\n        ndk {\n            abiFilters "arm64-v8a", "x86_64"\n        }\n`,
      );
    }
    if (!contents.includes("chaquopy {")) {
      contents += `\nchaquopy {\n  defaultConfig {\n    version = "${PYTHON_VERSION}"\n    buildPython("python${PYTHON_VERSION}")\n    pip {\n      install("cryptography==42.0.8")\n      install("cffi==1.17.1")\n      install("rns==1.6.2")\n      install("lxmf==1.3.2")\n    }\n  }\n  sourceSets {\n    getByName("main") {\n      srcDir("../../modules/driftline-rns/android/src/main/python")\n    }\n  }\n}\n`;
    }
    config.modResults.contents = contents;
    return config;
  });
}

function withChaquopyProperties(config) {
  return withGradleProperties(config, (config) => {
    config.modResults = config.modResults.map((item) =>
      item.type === "property" && item.key === "reactNativeArchitectures"
        ? { ...item, value: "arm64-v8a,x86_64" }
        : item,
    );
    if (!config.modResults.some((item) => item.type === "property" && item.key === "ndkVersion")) {
      config.modResults.push({ type: "property", key: "ndkVersion", value: "28.0.12674087" });
    }
    return config;
  });
}

function withChaquopy(config) {
  return withChaquopyProperties(
    withChaquopyAppGradle(
      withChaquopyProjectGradle(withChaquopySettings(config)),
    ),
  );
}

module.exports = withChaquopy;
