/* Shared recipient storage for the payment form and favorites management page. */
const PayeeStore = (() => {
  const KEY = 'yijia_payee_favorites';
  const typeLabels = { company: '公司', person: '自然人', employee: '員工' };
  const methodLabels = { transfer: '匯款轉帳', card: '線上刷卡', cash: '現金', check: '支票' };
  const fields = ['payee', 'payeeType', 'payMethod', 'taxId', 'bankName', 'bankBranch', 'bankAccount', 'fixedCardUrl'];

  function isCardUrl(value) {
    try {
      const url = new URL(value);
      return /^https?:\/\//i.test(value) && !url.username && !url.password;
    } catch { return false; }
  }

  function normalize(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('付款對象資料格式不正確。');
    const result = {};
    fields.forEach(field => {
      const text = value[field] ?? '';
      if (typeof text !== 'string' || text.length > 10000) throw new Error('付款對象欄位格式不正確。');
      result[field] = text.trim();
    });
    if (!result.payee) throw new Error('請填寫付款對象（戶名）。');
    if (!Object.hasOwn(typeLabels, result.payeeType) || !Object.hasOwn(methodLabels, result.payMethod)) throw new Error('請選擇受款方身分與付款方式。');
    if (result.payeeType === 'employee') result.taxId = '';
    if (result.fixedCardUrl && !isCardUrl(result.fixedCardUrl)) throw new Error('固定刷卡連結須為有效的 HTTP 或 HTTPS 網址。');
    if ((result.payMethod === 'transfer' || result.bankAccount) && !result.bankName && ['transfer', 'card'].includes(result.payMethod)) {
      throw new Error('請填寫匯款銀行。');
    }
    if (!['transfer', 'card'].includes(result.payMethod)) {
      result.bankName = result.bankBranch = result.bankAccount = '';
    }
    if (!result.fixedCardUrl) delete result.fixedCardUrl;
    return result;
  }

  function getAll() {
    const raw = localStorage.getItem(KEY);
    let records;
    try { records = raw === null ? [] : JSON.parse(raw); }
    catch { throw new Error('付款對象名單無法讀取，請先保留瀏覽器資料並檢查。'); }
    if (!Array.isArray(records)) throw new Error('付款對象名單格式不正確。');
    const ids = new Set();
    return records.map(record => {
      if (!record || typeof record.id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(record.id) || ids.has(record.id)) throw new Error('付款對象識別碼不正確或重複。');
      ids.add(record.id);
      return { id: record.id, ...normalize(record) };
    });
  }

  function write(records) {
    localStorage.setItem(KEY, JSON.stringify(records));
    window.dispatchEvent(new Event('payee-favorites-changed'));
  }

  function save(value, existingId = '') {
    const normalized = normalize(value);
    const records = getAll();
    const index = records.findIndex(record => record.id === existingId);
    if (existingId && index === -1) throw new Error('原付款對象已被刪除，請取消編輯後重新新增。');
    if (records.some(record => record.payee === normalized.payee && record.id !== existingId)) throw new Error('此戶名已存在，請編輯原有資料或使用不同戶名。');
    const record = { id: existingId || crypto.randomUUID(), ...normalized };
    if (index === -1) records.push(record);
    else records[index] = record;
    write(records);
    return record;
  }

  function remove(id) {
    write(getAll().filter(record => record.id !== id));
  }

  return { KEY, typeLabels, methodLabels, normalize, isCardUrl, getAll, save, remove };
})();
