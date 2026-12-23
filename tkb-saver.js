(async function () {
  /* Xóa thẻ <script> loader sau khi chạy để giữ DOM sạch */
  if (document.currentScript) {
    document.currentScript.remove();
  }

  /* === Cấu hình lưu trữ === */
  const PANEL_ID = '__tkb_hust_saver_bar__';
  const TOOL_VERSION = '2.1';
  const LS_KEY = 'tkb_hust_full_save_v1';
  const DB_NAME = 'tkb_hust_saver_db';
  const STORE_NAME = 'files';
  const FILE_KEY = 'excel_file';

  if (!location.hostname.includes('hungitb.github.io') || !location.pathname.includes('tkb-hust')) {
    alert('Bookmarklet này chỉ dùng trên trang https://hungitb.github.io/tkb-hust/');
    return;
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let isInjectingExcel = false;

  /* === IndexedDB: Lưu và đọc file Excel (.xlsx / .xls) === */
  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveExcelToDB(file) {
    const buf = await file.arrayBuffer();
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(
        {
          name: file.name,
          type: file.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          buf: buf,
          savedAt: Date.now()
        },
        FILE_KEY
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadExcelFromDB() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(FILE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  /* === Tìm phần tử theo nhãn hiển thị (không phụ thuộc class/id bị đổi khi web cập nhật) === */
  function getFileInput() {
    return (
      document.querySelector('input[type="file"][accept*="xls"]') ||
      document.querySelector('input[type="file"]')
    );
  }

  function isExcelLoaded() {
    return Array.from(document.querySelectorAll('label')).some((el) =>
      el.textContent.includes('[Để đổi file ấn lại vào đây]')
    );
  }

  function progTextToName(txt) {
    const u = String(txt || '').toUpperCase();
    if (u.includes('ELITECH')) return 'ELITECH';
    if (u.includes('SIE')) return 'SIE';
    return 'CT CHUẨN';
  }

  function resolveSavedProgName(val, isLegacyV1) {
    if (isLegacyV1) {
      if (val === 'q60') return 'ELITECH';
      if (val === 'w524') return 'SIE';
      if (val === 'p99') return 'CT CHUẨN';
    }
    return progTextToName(val);
  }

  function getProgramRadios() {
    const map = {};
    document.querySelectorAll('input[type="radio"]').forEach((r) => {
      const lbl = r.id ? document.querySelector('label[for="' + r.id + '"]') : r.nextElementSibling;
      if (!lbl) return;
      const t = lbl.textContent.trim().toUpperCase();
      if (t === 'CT CHUẨN' || t === 'ELITECH' || t === 'SIE') {
        map[t] = r;
      }
    });
    return map;
  }

  function getActiveProgramName() {
    const radios = getProgramRadios();
    for (const [name, r] of Object.entries(radios)) {
      if (r.checked) return name;
    }
    return 'CT CHUẨN';
  }

  function getAddCourseControls() {
    const lbl = Array.from(document.querySelectorAll('label')).find(
      (el) => el.textContent.trim() === 'Nhập mã học phần'
    );
    if (!lbl) return { input: null, button: null };
    const input = lbl.getAttribute('for') ? document.getElementById(lbl.getAttribute('for')) : null;
    const box = lbl.parentElement;
    const button = box
      ? Array.from(box.querySelectorAll('button')).find((b) => b.textContent.includes('Thêm môn học'))
      : null;
    return { input: input, button: button };
  }

  function getCourseCards() {
    const cards = [];
    document.querySelectorAll('button').forEach((btn) => {
      if (!btn.textContent.includes('Chọn lớp')) return;
      const card =
        btn.closest('.col-sm-6') || (btn.parentElement && btn.parentElement.parentElement);
      if (card && !cards.includes(card)) cards.push(card);
    });
    return cards;
  }

  function getCardHeader(card) {
    return (
      card.querySelector('span.c-mc.fs-8') ||
      Array.from(card.querySelectorAll('span')).find((s) => s.textContent.includes('•'))
    );
  }

  function getSkipMenuItem(card) {
    return Array.from(card.querySelectorAll('li')).find((li) => {
      const t = li.textContent.trim();
      return t === 'Tạm bỏ qua khi xếp TKB' || t === 'Thêm lại môn này';
    });
  }

  function getAdvancedSettingsBtn() {
    return Array.from(document.querySelectorAll('div, button, a, span')).find(
      (el) => el.children.length === 0 && el.textContent.trim() === 'Cài đặt trang web nâng cao'
    );
  }

  async function openModalByClick(triggerEl) {
    if (!triggerEl) return null;
    const before = new Set(Array.from(document.body.children));
    triggerEl.click();
    for (let i = 0; i < 20; i++) {
      await sleep(25);
      const added = Array.from(document.body.children).filter(
        (el) => !before.has(el) && el.id !== PANEL_ID
      );
      if (added.length) return added[added.length - 1];
    }
    return null;
  }

  async function closeModal(modal) {
    if (!modal) return;
    modal.click();
    for (let i = 0; i < 20; i++) {
      if (!document.body.contains(modal)) break;
      await sleep(25);
    }
  }

  function setStatus(msg, bg) {
    const st = document.getElementById('__tkb_saver_status__');
    if (st) {
      st.textContent = msg;
      st.style.background = bg || 'rgba(0,0,0,0.22)';
    }
  }

  async function refreshSummary() {
    const raw = localStorage.getItem(LS_KEY);
    const rec = await loadExcelFromDB().catch(() => null);
    if (!raw && !rec) {
      setStatus('Chưa có bản lưu. Bấm "Lưu trạng thái" để lưu lại!');
      return;
    }

    const parts = [];
    if (raw) {
      try {
        const d = JSON.parse(raw);
        const t = d.savedAt
          ? new Date(d.savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
          : '';
        parts.push('Đã lưu ' + (d.courses || []).length + ' môn' + (t ? ' (' + t + ')' : ''));
      } catch (e) {}
    }

    if (rec) {
      parts.push('Excel: ' + rec.name);
    } else {
      parts.push('Chưa lưu file Excel');
    }

    setStatus(parts.join(' • '));
  }

  /* Tự động nhớ file Excel nếu người dùng chọn file trực tiếp trên web */
  function hookFileInput() {
    const inp = getFileInput();
    if (!inp || inp.__tkbSaverHooked) return;
    inp.__tkbSaverHooked = true;
    inp.addEventListener(
      'change',
      async function () {
        if (isInjectingExcel) return;
        const f = this.files && this.files[0];
        if (f && (f.name.endsWith('.xlsx') || f.name.endsWith('.xls'))) {
          try {
            await saveExcelToDB(f);
            setStatus('Đã tự nhớ file Excel: ' + f.name, 'rgba(22,163,74,0.45)');
          } catch (e) {
            console.error(e);
          }
        }
      },
      true
    );
  }

  /* === Đọc & áp dụng Cài đặt trang web nâng cao theo nhãn văn bản === */
  function findControlByLabel(modal, textPart) {
    const lbl = Array.from(modal.querySelectorAll('label')).find((el) =>
      el.textContent.includes(textPart)
    );
    if (!lbl) return null;
    const id = lbl.getAttribute('for');
    return id ? modal.querySelector('#' + CSS.escape(id)) || document.getElementById(id) : null;
  }

  async function readAdvancedSettings() {
    const btn = getAdvancedSettingsBtn();
    const modal = await openModalByClick(btn);
    if (!modal) return {};
    modal.style.opacity = '0';

    const adv = {};
    const sel = findControlByLabel(modal, 'Giới hạn số kết quả tìm kiếm');
    if (sel && sel.options && sel.selectedIndex >= 0) {
      adv.limitText = sel.options[sel.selectedIndex].textContent.trim();
    }

    const cbMap = [
      ['freshman', 'Các lớp của sinh viên năm nhất'],
      ['interleave', 'Cho phép 2 môn khác nhau xếp lịch học xen kẽ'],
      ['noConsecutive', 'Bỏ qua các kết quả có 2 lớp học liên tiếp nhau']
    ];
    for (const [key, labelText] of cbMap) {
      const cb = findControlByLabel(modal, labelText);
      if (cb) adv[key] = !!cb.checked;
    }

    await closeModal(modal);
    return adv;
  }

  async function applyAdvancedSettings(adv) {
    if (!adv || !Object.keys(adv).length) return;
    const btn = getAdvancedSettingsBtn();
    const modal = await openModalByClick(btn);
    if (!modal) return;
    modal.style.opacity = '0';

    const legacyLimits = {
      tdb1: '10',
      x53: '1,000,000',
      d93: '10,000,000 (Tốc độ khá chậm)',
      x05: 'Không giới hạn (Chậm)'
    };
    const targetLimit = adv.limitText || legacyLimits[adv.pb1];
    if (targetLimit) {
      const sel = findControlByLabel(modal, 'Giới hạn số kết quả tìm kiếm');
      if (sel && sel.options) {
        const opt = Array.from(sel.options).find((o) => o.textContent.trim() === targetLimit);
        if (opt && sel.value !== opt.value) {
          sel.value = opt.value;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    }

    const cbMap = [
      ['freshman', 'i6', 'Các lớp của sinh viên năm nhất'],
      ['interleave', 'r13', 'Cho phép 2 môn khác nhau xếp lịch học xen kẽ'],
      ['noConsecutive', 'z5', 'Bỏ qua các kết quả có 2 lớp học liên tiếp nhau']
    ];
    for (const [key, legacyKey, labelText] of cbMap) {
      const val = typeof adv[key] === 'boolean' ? adv[key] : adv[legacyKey];
      if (typeof val !== 'boolean') continue;
      const cb = findControlByLabel(modal, labelText);
      if (cb && cb.checked !== val) {
        cb.checked = val;
        cb.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    await closeModal(modal);
  }

  /* === Lưu toàn bộ môn, từng lớp, buổi nghỉ và cài đặt === */
  async function doSave() {
    setStatus('Đang quét môn học & từng lớp...', 'rgba(202,138,4,0.45)');
    try {
      const program = getActiveProgramName();

      const days = {};
      document.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        if (/^b[2-8][ma]$/.test(cb.id)) days[cb.id] = !!cb.checked;
      });

      const advanced = await readAdvancedSettings();
      const courses = [];
      const cards = getCourseCards();

      for (const card of cards) {
        const header = getCardHeader(card);
        if (!header) continue;

        const parts = header.textContent.split('•');
        const code = (parts[0] || '').trim();
        const progName = progTextToName(parts[1] || '');
        const skipItem = getSkipMenuItem(card);
        const skipped = skipItem ? skipItem.textContent.trim() === 'Thêm lại môn này' : false;

        const classes = {};
        const chooseBtn = Array.from(card.querySelectorAll('button')).find((b) =>
          b.textContent.includes('Chọn lớp')
        );

        if (chooseBtn) {
          const modal = await openModalByClick(chooseBtn);
          if (modal) {
            modal.style.opacity = '0';
            modal.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
              const sp = cb.nextElementSibling;
              if (!sp || !sp.textContent.includes('Loại lớp:')) return;
              const cid = sp.textContent.split('•')[0].trim();
              if (cid) classes[cid] = !!cb.checked;
            });
            await closeModal(modal);
          }
        }

        courses.push({ code: code, progName: progName, skipped: skipped, classes: classes });
      }

      if (courses.length === 0) {
        setStatus(
          'Không tìm thấy môn học nào để lưu! Hãy về màn hình chọn môn (bấm Quay lại) rồi thử lại.',
          'rgba(220,38,38,0.5)'
        );
        return;
      }

      const data = {
        version: 2,
        savedAt: Date.now(),
        program: program,
        days: days,
        advanced: advanced,
        courses: courses
      };
      localStorage.setItem(LS_KEY, JSON.stringify(data));

      const hasExcel = !!(await loadExcelFromDB());
      const totalClasses = courses.reduce((s, c) => s + Object.keys(c.classes).length, 0);

      if (hasExcel) {
        setStatus(
          'Đã lưu ' + courses.length + ' môn (' + totalClasses + ' lớp) + Excel!',
          'rgba(22,163,74,0.45)'
        );
      } else {
        setStatus(
          'Đã lưu ' + courses.length + ' môn! Bấm "Lưu file Excel" 1 lần để lần sau tự nạp.',
          'rgba(202,138,4,0.45)'
        );
      }
    } catch (e) {
      console.error(e);
      setStatus('Lỗi khi lưu: ' + e.message, 'rgba(220,38,38,0.5)');
    }
  }

  /* === Nạp lại file Excel từ IndexedDB vào web === */
  async function injectExcelFromDB() {
    const rec = await loadExcelFromDB();
    if (!rec) return { ok: false, reason: 'no_file' };

    const inp = getFileInput();
    if (!inp) return { ok: false, reason: 'no_input' };

    const file = new File([rec.buf], rec.name, { type: rec.type });
    const dt = new DataTransfer();
    dt.items.add(file);

    isInjectingExcel = true;
    try {
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      setTimeout(() => {
        isInjectingExcel = false;
      }, 300);
    }

    setStatus('Đang nạp file Excel: ' + rec.name + '...', 'rgba(202,138,4,0.45)');
    for (let i = 0; i < 120; i++) {
      await sleep(100);
      if (isExcelLoaded()) {
        await sleep(150);
        return { ok: true };
      }
    }
    return { ok: isExcelLoaded(), reason: 'timeout' };
  }

  /* === Khôi phục toàn bộ trạng thái đã lưu === */
  async function doRestore() {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) {
      setStatus('Chưa có bản lưu nào!', 'rgba(220,38,38,0.5)');
      return;
    }

    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      setStatus('Dữ liệu lưu bị lỗi!', 'rgba(220,38,38,0.5)');
      return;
    }

    const isLegacyV1 = !data.version || data.version < 2;

    try {
      if (!isExcelLoaded()) {
        const res = await injectExcelFromDB();
        if (!res.ok) {
          if (res.reason === 'no_file') {
            setStatus(
              'Chưa có file Excel đã lưu. Bấm "Lưu file Excel" hoặc tải file lên web rồi bấm Khôi phục!',
              'rgba(220,38,38,0.5)'
            );
          } else {
            setStatus(
              'Không tự nạp được file Excel. Hãy tải file Excel trực tiếp lên web rồi bấm Khôi phục!',
              'rgba(220,38,38,0.5)'
            );
          }
          return;
        }
      }

      setStatus('Đang khôi phục cài đặt, môn & từng lớp...', 'rgba(202,138,4,0.45)');
      await applyAdvancedSettings(data.advanced);

      if (data.days) {
        Object.entries(data.days).forEach(([id, val]) => {
          const cb = document.getElementById(id);
          if (cb && cb.checked !== !!val) {
            cb.checked = !!val;
            cb.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
      }

      const findCard = (code) =>
        getCourseCards().find((c) => {
          const h = getCardHeader(c);
          return h && h.textContent.split('•')[0].trim().toUpperCase() === code.toUpperCase();
        });

      const radios = getProgramRadios();
      const controls = getAddCourseControls();

      for (const course of data.courses || []) {
        let card = findCard(course.code);
        if (!card && controls.input && controls.button) {
          const progName = course.progName || resolveSavedProgName(course.progId, isLegacyV1);
          const radio = radios[progName] || radios['CT CHUẨN'];
          if (radio && !radio.checked) {
            radio.checked = true;
            radio.dispatchEvent(new Event('change', { bubbles: true }));
          }
          controls.input.value = course.code;
          controls.input.dispatchEvent(new Event('input', { bubbles: true }));
          controls.button.click();
          await sleep(90);
          card = findCard(course.code);
        }

        if (!card) continue;

        const skipItem = getSkipMenuItem(card);
        const curSkipped = skipItem ? skipItem.textContent.trim() === 'Thêm lại môn này' : false;
        if (!!course.skipped !== curSkipped && skipItem) {
          skipItem.click();
          await sleep(40);
        }

        const savedClasses = course.classes || {};
        if (Object.keys(savedClasses).length > 0) {
          const chooseBtn = Array.from(card.querySelectorAll('button')).find((b) =>
            b.textContent.includes('Chọn lớp')
          );
          if (chooseBtn) {
            const modal = await openModalByClick(chooseBtn);
            if (modal) {
              modal.style.opacity = '0';
              modal.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
                const sp = cb.nextElementSibling;
                if (!sp || !sp.textContent.includes('Loại lớp:')) return;
                const cid = sp.textContent.split('•')[0].trim();
                if (Object.prototype.hasOwnProperty.call(savedClasses, cid)) {
                  const target = !!savedClasses[cid];
                  if (cb.checked !== target) {
                    cb.checked = target;
                    cb.dispatchEvent(new Event('change', { bubbles: true }));
                  }
                }
              });
              await closeModal(modal);
            }
          }
        }
      }

      if (data.program) {
        const progName = resolveSavedProgName(data.program, isLegacyV1);
        const r = radios[progName];
        if (r && !r.checked) {
          r.checked = true;
          r.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }

      setStatus(
        'Khôi phục xong ' + (data.courses || []).length + ' môn & toàn bộ lớp!',
        'rgba(22,163,74,0.45)'
      );
    } catch (e) {
      console.error(e);
      setStatus('Lỗi khi khôi phục: ' + e.message, 'rgba(220,38,38,0.5)');
    }
  }

  /* === Chọn file Excel để lưu riêng vào bộ nhớ trình duyệt === */
  function pickExcelToSave() {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.xlsx,.xls';
    picker.onchange = async () => {
      const f = picker.files && picker.files[0];
      if (!f) return;
      try {
        await saveExcelToDB(f);
        setStatus('Đã lưu file Excel: ' + f.name, 'rgba(22,163,74,0.45)');
      } catch (e) {
        setStatus('Lỗi lưu Excel: ' + e.message, 'rgba(220,38,38,0.5)');
      }
    };
    picker.click();
  }

  /* === Khởi tạo giao diện bảng điều khiển === */
  hookFileInput();

  const existing = document.getElementById(PANEL_ID);
  if (existing) {
    if (existing.dataset.version === TOOL_VERSION) {
      existing.style.display = existing.style.display === 'none' ? 'flex' : 'none';
      if (existing.style.display !== 'none') await refreshSummary();
      return;
    }
    existing.remove();
  }

  const bar = document.createElement('div');
  bar.id = PANEL_ID;
  bar.dataset.version = TOOL_VERSION;
  bar.style.cssText =
    'position:fixed;top:16px;right:16px;z-index:2147483647;width:360px;' +
    'background:linear-gradient(145deg,#15803d,#166534,#14532d);color:#ffffff;' +
    'padding:16px 18px 13px;border-radius:16px;box-shadow:0 14px 36px rgba(20,83,45,0.42),0 2px 8px rgba(0,0,0,0.2);' +
    'font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;display:flex;flex-direction:column;gap:12px;' +
    'border:1px solid rgba(187,247,208,0.35);backdrop-filter:blur(8px);user-select:none;';

  const header = document.createElement('div');
  header.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;cursor:move;' +
    'padding-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.18);';

  const title = document.createElement('div');
  title.style.cssText =
    'font-weight:700;font-size:15px !important;letter-spacing:0.2px;display:flex;align-items:center;gap:6px;white-space:nowrap;';
  title.textContent = '📚 Lưu & Khôi phục TKB HUST';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.title = 'Ẩn bảng';
  closeBtn.style.cssText =
    'background:rgba(255,255,255,0.16);color:#fff;border:0;border-radius:8px;width:28px !important;min-width:0 !important;height:28px !important;padding:0 !important;flex-shrink:0;' +
    'cursor:pointer;font-weight:700;font-size:13px !important;line-height:1;display:flex;align-items:center;justify-content:center;transition:background .15s;';
  closeBtn.onmouseenter = () => { closeBtn.style.background = 'rgba(255,255,255,0.28)'; };
  closeBtn.onmouseleave = () => { closeBtn.style.background = 'rgba(255,255,255,0.16)'; };
  closeBtn.onclick = () => { bar.style.display = 'none'; };

  header.append(title, closeBtn);

  /* Cho phép kéo thả bảng bằng thanh tiêu đề */
  let dragging = false;
  let ox = 0;
  let oy = 0;
  header.onmousedown = (e) => {
    if (e.target === closeBtn) return;
    dragging = true;
    const rect = bar.getBoundingClientRect();
    bar.style.left = rect.left + 'px';
    bar.style.top = rect.top + 'px';
    bar.style.right = 'auto';
    ox = e.clientX - rect.left;
    oy = e.clientY - rect.top;
  };
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    bar.style.left = Math.max(0, e.clientX - ox) + 'px';
    bar.style.top = Math.max(0, e.clientY - oy) + 'px';
  });
  window.addEventListener('mouseup', () => { dragging = false; });

  const btnGrid = document.createElement('div');
  btnGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;';

  const mkBtn = (label, bg, hoverBg, fn, fullWidth) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText =
      'background:' + bg + ';color:#fff;border:1px solid rgba(255,255,255,0.22);border-radius:10px;' +
      'padding:11px 14px;cursor:pointer;font-weight:700;font-size:14px;transition:transform .1s,background .15s;' +
      'box-shadow:0 3px 10px rgba(0,0,0,0.16);' + (fullWidth ? 'grid-column:1 / -1;' : '');
    b.onmouseenter = () => { b.style.background = hoverBg; };
    b.onmouseleave = () => { b.style.background = bg; };
    b.onmousedown = () => { b.style.transform = 'scale(0.98)'; };
    b.onmouseup = () => { b.style.transform = 'scale(1)'; };
    b.onclick = fn;
    return b;
  };

  btnGrid.append(
    mkBtn('💾 Lưu trạng thái', '#22c55e', '#16a34a', doSave, false),
    mkBtn('♻️ Khôi phục', '#0ea5e9', '#0284c7', doRestore, false),
    mkBtn('📂 Lưu file Excel (.xlsx)', 'rgba(255,255,255,0.16)', 'rgba(255,255,255,0.26)', pickExcelToSave, true)
  );

  const st = document.createElement('div');
  st.id = '__tkb_saver_status__';
  st.style.cssText =
    'font-size:13px;color:#ecfdf5;background:rgba(0,0,0,0.22);padding:9px 11px;border-radius:9px;' +
    'word-break:break-word;border:1px solid rgba(255,255,255,0.12);';
  st.textContent = 'Đang kiểm tra bản lưu...';

  const footer = document.createElement('div');
  footer.style.cssText =
    'display:flex;justify-content:center;align-items:center;gap:4px;' +
    'margin-top:-2px;text-align:center;';
  footer.innerHTML =
    '<span style="font-size:12px !important;font-weight:400 !important;color:rgba(220,252,231,0.85) !important;line-height:1.2 !important;">Made by hminh</span>' +
    '<span style="color:#fda4af !important;font-size:11px !important;line-height:1.2 !important;">&#9829;</span>' +
    '<span style="font-size:10px !important;font-weight:400 !important;color:rgba(220,252,231,0.65) !important;line-height:1.2 !important;">v' + TOOL_VERSION + '</span>';

  bar.append(header, btnGrid, st, footer);
  document.body.appendChild(bar);

  await refreshSummary();
})();
