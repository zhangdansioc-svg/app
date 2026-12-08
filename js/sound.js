(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});
  var ctx = null;
  var enabled = true;

  function getContext() {
    if (!enabled) return null;
    try {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function playTone(freq, duration, type, delay, volume) {
    var audio = getContext();
    if (!audio) return;
    try {
      var now = audio.currentTime + (delay || 0);
      var osc = audio.createOscillator();
      var gain = audio.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume || 0.14, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {}
  }

  PetApp.Sound = {
    setEnabled: function (val) {
      enabled = Boolean(val);
    },
    playClick: function () {
      playTone(540, 0.055, 'sine', 0, 0.06);
    },
    playPet: function () {
      playTone(620, 0.1, 'triangle', 0, 0.12);
      playTone(880, 0.12, 'triangle', 0.065, 0.1);
    },
    playEat: function () {
      playTone(520, 0.08, 'triangle', 0, 0.13);
      playTone(680, 0.09, 'triangle', 0.09, 0.14);
      playTone(920, 0.14, 'sine', 0.18, 0.13);
    },
    playCrack: function () {
      playTone(220, 0.07, 'square', 0, 0.08);
      playTone(760, 0.06, 'triangle', 0.03, 0.1);
    },
    playStar: function () {
      playTone(587.33, 0.12, 'triangle', 0, 0.14);
      playTone(783.99, 0.14, 'triangle', 0.08, 0.14);
      playTone(1046.5, 0.22, 'sine', 0.16, 0.16);
    },
    playDeduct: function () {
      playTone(320, 0.14, 'sine', 0, 0.11);
      playTone(240, 0.18, 'sine', 0.1, 0.1);
    },
    playDrumroll: function () {
      var notes = [330, 370, 415, 466, 523, 587];
      for (var i = 0; i < notes.length; i++) {
        playTone(notes[i], 0.1, 'triangle', i * 0.11, 0.1);
      }
    },
    playGachaReveal: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      for (var i = 0; i < notes.length; i++) {
        playTone(notes[i], 0.24, 'triangle', i * 0.075, 0.16);
      }
    },
    playEvolve: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      for (var i = 0; i < notes.length; i++) {
        playTone(notes[i], 0.22, 'triangle', i * 0.09, 0.16);
      }
    }
  };
})(window);
