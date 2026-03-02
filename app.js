// ============================================
// MY REFRIGERATOR - Smart Food Tracker
// Main Application Logic
// ============================================

// ===== DATA STORE =====
const DB = {
  // Get data from localStorage
  get(key) {
    try {
      return JSON.parse(localStorage.getItem('fridge_' + key)) || null;
    } catch { return null; }
  },
  // Save data to localStorage
  set(key, value) {
    localStorage.setItem('fridge_' + key, JSON.stringify(value));
  },
  // Remove data
  remove(key) {
    localStorage.removeItem('fridge_' + key);
  }
};

// ===== DEFAULT DATA =====
const DEFAULT_DATA = {
  users: [
    { id: 1, firstName: 'Ahmed', lastName: 'Ali', email: 'admin@gmail.com', password: '123456' }
  ],
  products: [
    { id: 1, name: 'Apple', category: 'vegetables', qty: 10, unit: 'pcs', expDate: '2026-01-28', addedDate: '2026-01-10' },
    { id: 2, name: 'Tomato', category: 'vegetables', qty: 20, unit: 'pcs', expDate: '2026-01-08', addedDate: '2026-01-05' },
    { id: 3, name: 'Orange', category: 'vegetables', qty: 10, unit: 'pcs', expDate: '2026-01-25', addedDate: '2026-01-12' },
    { id: 4, name: 'Chicken', category: 'meat', qty: 2, unit: 'kg', expDate: '2026-01-15', addedDate: '2026-01-12' },
    { id: 5, name: 'Lamb', category: 'meat', qty: 1, unit: 'kg', expDate: '2026-01-30', addedDate: '2026-01-13' },
    { id: 6, name: 'Milk', category: 'dairy', qty: 3, unit: 'L', expDate: '2026-02-05', addedDate: '2026-01-10' },
    { id: 7, name: 'Cheese', category: 'dairy', qty: 5, unit: 'pcs', expDate: '2026-01-08', addedDate: '2026-01-05' },
    { id: 8, name: 'Pizza', category: 'frozen', qty: 2, unit: 'pcs', expDate: '2026-01-08', addedDate: '2025-12-20' },
    { id: 9, name: 'French Fries', category: 'frozen', qty: 1, unit: 'bag', expDate: '2026-03-10', addedDate: '2026-01-01' },
    { id: 10, name: 'Canned Beans', category: 'canned', qty: 4, unit: 'cans', expDate: '2027-05-01', addedDate: '2025-11-01' },
    { id: 11, name: 'Tomato Paste', category: 'canned', qty: 3, unit: 'cans', expDate: '2027-08-15', addedDate: '2025-11-05' },
    { id: 12, name: 'Water', category: 'others', qty: 6, unit: 'btl', expDate: '2026-01-07', addedDate: '2026-01-05' },
    { id: 13, name: 'Soda', category: 'others', qty: 4, unit: 'cans', expDate: '2026-01-28', addedDate: '2026-01-10' },
    { id: 14, name: 'Chocolate', category: 'others', qty: 2, unit: 'Cn', expDate: '2026-01-28', addedDate: '2026-01-15' }
  ],
  removedProducts: [
    { id: 101, name: 'Tomato', category: 'vegetables', removedDate: new Date().toISOString(), reason: 'expired' },
    { id: 102, name: 'Lamb', category: 'meat', removedDate: new Date(Date.now() - 86400000).toISOString(), reason: 'consumed' },
    { id: 103, name: 'Cheese', category: 'dairy', removedDate: new Date(Date.now() - 3 * 86400000).toISOString(), reason: 'expired' },
    { id: 104, name: 'Cron', category: 'others', removedDate: new Date(Date.now() - 4 * 86400000).toISOString(), reason: 'expired' },
    { id: 105, name: 'Yogurt', category: 'dairy', removedDate: new Date(Date.now() - 5 * 86400000).toISOString(), reason: 'consumed' },
  ],
  sensorData: {
    connected: true,
    temperature: 2,
    humidity: 65,
    lastUpdate: new Date().toISOString()
  },
  weeklyConsumption: [3, 10, 7, 8, 9, 2, 13],
  monthlyConsumption: [18, 22, 19, 25, 21, 17, 28, 24, 20, 23, 16, 19]
};

// ===== INIT APP =====
function initApp() {
  // Set defaults if first time
  if (!DB.get('products')) DB.set('products', DEFAULT_DATA.products);
  if (!DB.get('users')) DB.set('users', DEFAULT_DATA.users);
  if (!DB.get('removedProducts')) DB.set('removedProducts', DEFAULT_DATA.removedProducts);
  if (!DB.get('sensorData')) DB.set('sensorData', DEFAULT_DATA.sensorData);
  if (!DB.get('weeklyConsumption')) DB.set('weeklyConsumption', DEFAULT_DATA.weeklyConsumption);
  if (!DB.get('monthlyConsumption')) DB.set('monthlyConsumption', DEFAULT_DATA.monthlyConsumption);
}

// ===== AUTH HELPERS =====
function getCurrentUser() {
  return DB.get('currentUser');
}

function requireAuth() {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = 'index.html';
    return false;
  }
  return user;
}

function logout() {
  DB.remove('currentUser');
  window.location.href = 'index.html';
}

// ===== PRODUCT HELPERS =====
function getProducts() {
  return DB.get('products') || [];
}

function getProductsByCategory(category) {
  return getProducts().filter(p => p.category === category);
}

function addProduct(product) {
  const products = getProducts();
  const newProduct = {
    ...product,
    id: Date.now(),
    addedDate: new Date().toISOString()
  };
  products.push(newProduct);
  DB.set('products', products);
  return newProduct;
}

function deleteProduct(id) {
  const products = getProducts();
  const product = products.find(p => p.id === id);
  if (product) {
    const removed = DB.get('removedProducts') || [];
    removed.unshift({
      ...product,
      removedDate: new Date().toISOString(),
      reason: 'removed'
    });
    DB.set('removedProducts', removed.slice(0, 50));
  }
  DB.set('products', products.filter(p => p.id !== id));
}

function getTotalProducts() {
  return getProducts().length;
}

// ===== EXPIRY HELPERS =====
function getDaysUntilExpiry(expDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expDate);
  exp.setHours(0, 0, 0, 0);
  return Math.floor((exp - today) / 86400000);
}

function getExpiryStatus(expDate) {
  const days = getDaysUntilExpiry(expDate);
  if (days < 0) return 'expired';
  if (days <= 3) return 'soon';
  return 'fresh';
}

function getExpiryDotClass(expDate) {
  const status = getExpiryStatus(expDate);
  return status === 'expired' ? 'expired' : status === 'soon' ? 'soon' : 'fresh';
}

function formatExpDate(expDate) {
  const d = new Date(expDate);
  const day = d.getDate();
  const month = d.toLocaleString('en', { month: 'short' });
  const year = String(d.getFullYear()).slice(-2);
  return `${day} ${month} ${year}`;
}

// ===== NOTIFICATION HELPERS =====
function getExpiredProducts() {
  return getProducts().filter(p => getExpiryStatus(p.expDate) === 'expired');
}

function getSoonProducts() {
  return getProducts().filter(p => getExpiryStatus(p.expDate) === 'soon');
}

function getNotificationCount() {
  return getExpiredProducts().length + getSoonProducts().length;
}

// ===== SENSOR HELPERS =====
function getSensorData() {
  return DB.get('sensorData') || DEFAULT_DATA.sensorData;
}

function updateSensorData(data) {
  const current = getSensorData();
  DB.set('sensorData', { ...current, ...data, lastUpdate: new Date().toISOString() });
}

// ===== UI HELPERS =====
function showToast(message, type = 'success') {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = `toast ${type}`;
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove('show');
    document.body.style.overflow = '';
  }
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('show');
  }
}

// ===== RENDER HELPERS =====
function renderCategoryStats() {
  const products = getProducts();
  const categories = {
    vegetables: products.filter(p => p.category === 'vegetables').length,
    meat: products.filter(p => p.category === 'meat').length,
    dairy: products.filter(p => p.category === 'dairy').length,
    frozen: products.filter(p => p.category === 'frozen').length,
    canned: products.filter(p => p.category === 'canned').length,
    others: products.filter(p => p.category === 'others').length
  };
  return categories;
}

function updateBadges() {
  const count = getNotificationCount();
  document.querySelectorAll('.notif-badge').forEach(el => {
    el.textContent = count;
    el.style.display = count > 0 ? 'flex' : 'none';
  });
}

// ===== CATEGORY CONFIG =====
const CATEGORIES = {
  vegetables: { label: 'Vegetables & Fruits', emoji: '🥦', color: '#10b981' },
  meat: { label: 'Meat', emoji: '🍗', color: '#ef4444' },
  dairy: { label: 'Dairy', emoji: '🥛', color: '#3b82f6' },
  frozen: { label: 'Frozen', emoji: '🍟', color: '#8b5cf6' },
  canned: { label: 'Canned', emoji: '🥫', color: '#f59e0b' },
  others: { label: 'Others', emoji: '🍫', color: '#6b7280' }
};

function getCategoryConfig(cat) {
  return CATEGORIES[cat] || { label: cat, emoji: '📦', color: '#6b7280' };
}

// ===== TIME HELPERS =====
function timeAgo(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diffDays = Math.floor((now - date) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  return `${diffDays} days ago`;
}

// ===== INIT =====
initApp();

// ===== SIDEBAR EVENTS (common) =====
document.addEventListener('DOMContentLoaded', () => {
  // Sidebar toggle
  const menuBtn = document.getElementById('menuBtn');
  const overlay = document.getElementById('sidebarOverlay');
  const sidebar = document.getElementById('sidebar');

  if (menuBtn) menuBtn.addEventListener('click', toggleSidebar);
  if (overlay) overlay.addEventListener('click', toggleSidebar);

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('show');
        document.body.style.overflow = '';
      }
    });
  });

  // Update user display
  const user = getCurrentUser();
  if (user) {
    document.querySelectorAll('.user-name-display').forEach(el => {
      el.textContent = user.firstName + ' ' + user.lastName;
    });
    document.querySelectorAll('.user-avatar').forEach(el => {
      el.textContent = user.firstName[0].toUpperCase();
    });
  }

  updateBadges();
});
