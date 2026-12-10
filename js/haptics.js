(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});
  var enabled = true;

  function setEnabled(val) {
    enabled = val !== false;
  }

  function isEnabled() {
    return enabled;
  }

  function getPlugin() {
    return global.Capacitor &&
      global.Capacitor.Plugins &&
      global.Capacitor.Plugins.Haptics
      ? global.Capacitor.Plugins.Haptics
      : null;
  }

  function fallbackVibrate(pattern) {
    try {
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate(pattern);
      }
    } catch (e) {}
  }

  function impact(style, fallbackMs) {
    if (!enabled) return;
    var plugin = getPlugin();
    if (plugin && typeof plugin.impact === 'function') {
      try {
        var res = plugin.impact({ style: style });
        if (res && typeof res.catch === 'function') res.catch(function () {});
        return;
      } catch (e) {}
    }
    fallbackVibrate(fallbackMs || 15);
  }

  function notify(type, fallbackPattern) {
    if (!enabled) return;
    var plugin = getPlugin();
    if (plugin && typeof plugin.notification === 'function') {
      try {
        var res = plugin.notification({ type: type });
        if (res && typeof res.catch === 'function') res.catch(function () {});
        return;
      } catch (e) {}
    }
    fallbackVibrate(fallbackPattern);
  }

  function tap() {
    impact('LIGHT', 10);
  }

  function light() {
    impact('LIGHT', 14);
  }

  function medium() {
    impact('MEDIUM', 24);
  }

  function heavy() {
    impact('HEAVY', 36);
  }

  function success() {
    notify('SUCCESS', [18, 40, 28]);
  }

  function warning() {
    notify('WARNING', [35, 35, 35]);
  }

  function evolve() {
    if (!enabled) return;
    notify('SUCCESS', [25, 45, 30, 45, 55]);
    var plugin = getPlugin();
    if (plugin && typeof plugin.vibrate === 'function') {
      setTimeout(function () {
        try {
          var res = plugin.vibrate({ duration: 120 });
          if (res && typeof res.catch === 'function') res.catch(function () {});
        } catch (e) {}
      }, 220);
    }
  }

  PetApp.Haptics = {
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    tap: tap,
    light: light,
    medium: medium,
    heavy: heavy,
    success: success,
    warning: warning,
    evolve: evolve
  };
})(window);
