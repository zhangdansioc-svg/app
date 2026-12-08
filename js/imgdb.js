(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});
  var DB_NAME = 'FamilyPetArtDB';
  var STORE_NAME = 'images';
  var DB_VERSION = 1;

  var db = null;
  var cache = {};

  function openDB() {
    return new Promise(function (resolve) {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      try {
        var req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (e) {
          var d = e.target.result;
          if (!d.objectStoreNames.contains(STORE_NAME)) {
            d.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = function (e) {
          resolve(e.target.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (err) {
        resolve(null);
      }
    });
  }

  function init() {
    return openDB().then(function (opened) {
      db = opened;
      if (!db) return cache;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, 'readonly');
          var store = tx.objectStore(STORE_NAME);
          var req = store.getAll();
          req.onsuccess = function () {
            var rows = req.result || [];
            cache = {};
            for (var i = 0; i < rows.length; i++) {
              if (rows[i] && rows[i].key && rows[i].dataUrl) {
                cache[rows[i].key] = rows[i].dataUrl;
              }
            }
            resolve(cache);
          };
          req.onerror = function () {
            resolve(cache);
          };
        } catch (err) {
          resolve(cache);
        }
      });
    });
  }

  function get(key) {
    return cache[key] || '';
  }

  function getAll() {
    var out = {};
    for (var k in cache) {
      if (Object.prototype.hasOwnProperty.call(cache, k)) out[k] = cache[k];
    }
    return out;
  }

  function set(key, dataUrl) {
    cache[key] = dataUrl;
    if (!db) return Promise.resolve();
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({ key: key, dataUrl: dataUrl, updatedAt: Date.now() });
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (err) {
        resolve();
      }
    });
  }

  function remove(key) {
    delete cache[key];
    if (!db) return Promise.resolve();
    return new Promise(function (resolve) {
      try {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (err) {
        resolve();
      }
    });
  }

  function compressImageFile(file, maxSize, quality) {
    var size = maxSize || 512;
    var q = quality || 0.88;
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('文件读取失败')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('图片格式不支持')); };
        img.onload = function () {
          var canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          var ctx = canvas.getContext('2d');
          var minSide = Math.min(img.width, img.height);
          var sx = (img.width - minSide) / 2;
          var sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', q));
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function exportPack() {
    var payload = {
      type: 'FamilyPetArtPack',
      version: 1,
      exportedAt: Date.now(),
      images: getAll()
    };
    var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    var d = new Date();
    var ds = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    a.download = '家宠精绘立绘包_' + ds + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function importPack(jsonText) {
    var parsed = JSON.parse(jsonText);
    var map = parsed && parsed.images && typeof parsed.images === 'object' ? parsed.images : parsed;
    if (!map || typeof map !== 'object') {
      throw new Error('立绘素材包格式不正确');
    }
    var keys = Object.keys(map).filter(function (k) {
      return typeof map[k] === 'string' && map[k].indexOf('data:image/') === 0;
    });
    if (!keys.length) {
      throw new Error('素材包里没有找到有效图片');
    }
    return Promise.all(keys.map(function (k) { return set(k, map[k]); })).then(function () {
      return keys.length;
    });
  }

  PetApp.ImgDB = {
    init: init,
    get: get,
    getAll: getAll,
    set: set,
    remove: remove,
    compressImageFile: compressImageFile,
    exportPack: exportPack,
    importPack: importPack
  };
})(window);
