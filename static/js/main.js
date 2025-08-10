// FILE: js/main.js
// Main JS for static prototype: products fetch, render, interactions.
// Works with localStorage to persist family cart and wishlist.

(async function(){
  const PRODUCTS_PATH = 'data/products.json';
  let products = [];
  try {
    const res = await fetch(PRODUCTS_PATH);
    products = await res.json();
  } catch (e) {
    console.error('Failed to load products.json. Run via HTTP server (Live Server or python -m http.server).', e);
    products = [];
  }

  // --- Utilities for localStorage ---
  const getActiveFamily = () => localStorage.getItem('shopTogether_activeFamily') || '';
  const setActiveFamily = (id) => {
    if(id) localStorage.setItem('shopTogether_activeFamily', id);
    else localStorage.removeItem('shopTogether_activeFamily');
    renderActiveFamily();
    updateAllCounters();
    renderCartItems();
  };

  const cartKey = (familyId) => `shopTogether_cart_${familyId}`;
  const getCart = (familyId) => {
    if(!familyId) return {};
    try {
      return JSON.parse(localStorage.getItem(cartKey(familyId))) || {};
    } catch { return {}; }
  };
  const saveCart = (familyId, cartObj) => {
    localStorage.setItem(cartKey(familyId), JSON.stringify(cartObj));
  };

  const getWishlist = () => JSON.parse(localStorage.getItem('shopTogether_wishlist') || '[]');
  const saveWishlist = (arr) => localStorage.setItem('shopTogether_wishlist', JSON.stringify(arr));

  // --- DOM Helpers & Rendering ---
  const qs = (s) => document.querySelector(s);
  const qsa = (s) => Array.from(document.querySelectorAll(s));

  function formatPrice(n){ return `$${n.toFixed(2)}`; }

  // Render featured products on index.html
  const featuredList = qs('#featuredList');
  if(featuredList){
    const featured = products.filter(p => p.featured).slice(0,6);
    featured.forEach(p => featuredList.appendChild(createProductCard(p)));
  }

  // Render products on products.html
  const productsGrid = qs('#productsGrid');
  if(productsGrid){
    products.forEach(p => productsGrid.appendChild(createProductCard(p)));
    // Setup category filter
    const catSelect = qs('#categorySelectProducts');
    populateCategories(catSelect);
    qs('#searchInputProducts')?.addEventListener('input', applyProductsFilter);
    catSelect?.addEventListener('change', applyProductsFilter);
  }

  // Populate categories in home and products pages
  function populateCategories(selectEl){
    if(!selectEl) return;
    const cats = Array.from(new Set(products.map(p=>p.category))).sort();
    cats.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c; opt.textContent = c;
      selectEl.appendChild(opt);
    });
  }
  populateCategories(qs('#categorySelect'));
  populateCategories(qs('#categorySelectProducts'));

  function applyProductsFilter(){
    const q = qs('#searchInputProducts')?.value?.toLowerCase() || '';
    const cat = qs('#categorySelectProducts')?.value || '';
    const grid = qs('#productsGrid');
    if(!grid) return;
    grid.innerHTML = '';
    const filtered = products.filter(p => {
      return (!cat || p.category === cat) &&
             (!q || p.title.toLowerCase().includes(q));
    });
    filtered.forEach(p => grid.appendChild(createProductCard(p)));
  }

  // Create a product card element
  function createProductCard(p){
    const el = document.createElement('article');
    el.className = 'product-card';
    el.setAttribute('aria-label', p.title);
    el.innerHTML = `
      <img class="product-image" src="${p.image}" alt="${p.title}">
      <div class="product-title">${p.title}</div>
      <div class="product-meta">
        <div class="price">${formatPrice(p.price)}</div>
        <div class="card-actions">
          <button class="btn add-to-cart" data-id="${p.id}">Add to Cart</button>
          <button class="btn wishlist-btn" data-id="${p.id}" aria-pressed="false">♡</button>
        </div>
      </div>
    `;

    // Events
    el.querySelector('.add-to-cart')?.addEventListener('click', () => {
      const family = getActiveFamily();
      if(!family){
        alert('Please join a Family ID from the Cart page before adding items to shared cart.');
        return;
      }
      addToCart(family, p.id, 1);
    });

    el.querySelector('.wishlist-btn')?.addEventListener('click', (ev) => {
      const id = p.id;
      toggleWishlist(id);
      ev.currentTarget.setAttribute('aria-pressed', isInWishlist(id));
      ev.currentTarget.textContent = isInWishlist(id) ? '♥' : '♡';
    });

    // mark if in wishlist
    if(isInWishlist(p.id)){
      const btn = el.querySelector('.wishlist-btn');
      btn.setAttribute('aria-pressed','true'); btn.textContent = '♥';
    }

    return el;
  }

  // Wishlist helpers
  function isInWishlist(id){ return getWishlist().includes(id); }
  function toggleWishlist(id){
    const list = getWishlist();
    const exists = list.includes(id);
    if(exists) {
      saveWishlist(list.filter(x => x !== id));
    } else {
      list.push(id); saveWishlist(list);
    }
    renderWishlist();
  }

  function renderWishlist(){
    const container = qs('#wishlist');
    if(!container) return;
    container.innerHTML = '';
    const list = getWishlist();
    const items = products.filter(p => list.includes(p.id));
    if(items.length === 0){ container.innerHTML = '<p class="muted">No items in wishlist yet.</p>'; return; }
    items.forEach(p => {
      const card = createProductCard(p);
      // Add special "Move to cart" button
      const moveBtn = document.createElement('button');
      moveBtn.className = 'btn';
      moveBtn.textContent = 'Add to Cart';
      moveBtn.addEventListener('click', ()=>{
        const fam = getActiveFamily();
        if(!fam) return alert('Join a Family ID on the Cart page to add to shared cart.');
        addToCart(fam, p.id, 1);
      });
      card.querySelector('.card-actions')?.appendChild(moveBtn);
      container.appendChild(card);
    });
  }
  renderWishlist();

  // Cart functions
  function addToCart(familyId, productId, qty){
    const cart = getCart(familyId);
    cart[productId] = (cart[productId] || 0) + qty;
    saveCart(familyId, cart);
    updateAllCounters();
    renderCartItems();
  }

  function removeFromCart(familyId, productId){
    const cart = getCart(familyId);
    delete cart[productId];
    saveCart(familyId, cart);
    updateAllCounters();
    renderCartItems();
  }

  function changeQty(familyId, productId, delta){
    const cart = getCart(familyId);
    const now = (cart[productId] || 0) + delta;
    if(now <= 0){ delete cart[productId]; } else cart[productId] = now;
    saveCart(familyId, cart);
    updateAllCounters();
    renderCartItems();
  }

  // Render cart items on cart page
  function renderCartItems(){
    const family = getActiveFamily();
    const container = qs('#cartItems');
    if(!container){
      updateAllCounters(); // still update counters if no cart page present
      return;
    }
    container.innerHTML = '';
    if(!family){
      qs('#activeFamilyText').textContent = 'Not joined to a family yet. Enter Family ID and click Join.';
      qs('#cartTotal').textContent = '$0.00';
      return;
    }
    qs('#activeFamilyText').textContent = `Active Family: ${family}`;
    const cart = getCart(family);
    const entries = Object.entries(cart);
    if(entries.length === 0){
      container.innerHTML = '<p class="muted">Cart is empty.</p>';
      qs('#cartTotal').textContent = '$0.00';
      return;
    }
    let total = 0;
    entries.forEach(([pid, qty])=>{
      const p = products.find(x=>x.id===pid);
      if(!p) return;
      const item = document.createElement('div');
      item.className = 'cart-item';
      item.innerHTML = `
        <img src="${p.image}" alt="${p.title}" style="width:80px;height:80px;object-fit:cover;border-radius:8px">
        <div style="flex:1">
          <div style="font-weight:600">${p.title}</div>
          <div class="muted">${p.category}</div>
        </div>
        <div style="text-align:right">
          <div>${formatPrice(p.price)}</div>
          <div class="qty-controls">
            <button class="btn" data-action="dec" data-id="${p.id}">-</button>
            <span style="padding:4px 8px">${qty}</span>
            <button class="btn" data-action="inc" data-id="${p.id}">+</button>
            <button class="btn ghost" data-action="remove" data-id="${p.id}">Remove</button>
          </div>
        </div>
      `;
      container.appendChild(item);

      total += p.price * qty;
    });

    qs('#cartTotal').textContent = formatPrice(total);

    // Attach events
    qsa('.qty-controls button').forEach(btn=>{
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      btn.addEventListener('click', ()=>{
        if(action === 'dec') changeQty(family, id, -1);
        if(action === 'inc') changeQty(family, id, +1);
        if(action === 'remove') removeFromCart(family, id);
      });
    });
  }

  // Update header counters for all pages
  function updateAllCounters(){
    const family = getActiveFamily();
    let count = 0;
    if(family){
      const cart = getCart(family);
      count = Object.values(cart).reduce((s,n)=>s+n,0);
    }
    qsa('#cartCounterHeader, #cartCounterHeader2, #cartCounterHeader3, #cartCounterHeader4').forEach(el=>{
      el.textContent = count;
      el.style.display = count > 0 ? 'inline-block' : 'none';
    });
  }
  updateAllCounters();

  // Family Join controls on cart page
  const joinBtn = qs('#joinFamilyBtn');
  joinBtn?.addEventListener('click', ()=>{
    const id = qs('#familyInput').value.trim();
    if(!id) return alert('Enter a Family ID (e.g. FAMILY123)');
    setActiveFamily(id);
  });
  qs('#clearFamilyBtn')?.addEventListener('click', ()=>{
    setActiveFamily('');
    alert('Left family. You can join another Family ID.');
  });

  function renderActiveFamily(){
    const txt = qs('#activeFamilyText');
    const fam = getActiveFamily();
    if(txt){
      txt.textContent = fam ? `Active Family: ${fam}` : 'Not joined to a family yet.';
    }
  }
  renderActiveFamily();
  renderCartItems();

  // Mobile nav toggle (works per-page)
  qsa('.mobile-menu-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const navId = btn.getAttribute('aria-controls');
      const nav = document.getElementById(navId) || btn.nextElementSibling;
      if(!nav) return;
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      nav.setAttribute('aria-hidden', String(expanded));
    });
  });

  // Initialize header search on home page
  qs('#searchInput')?.addEventListener('input', (ev)=>{
    const q = ev.target.value.trim().toLowerCase();
    // Show featured filtering in place
    const fl = qs('#featuredList');
    if(!fl) return;
    Array.from(fl.children).forEach(card=>{
      const title = card.querySelector('.product-title')?.textContent?.toLowerCase() || '';
      card.style.display = title.includes(q) ? '' : 'none';
    });
  });

  // Ensure wishlist button state appears correctly on Products page when rendered later
  document.addEventListener('click', function(e){
    // Keep wishlist visual state synced if user toggles from anywhere
    if(e.target.matches('.wishlist-btn')){
      // handled earlier via the click handler
    }
  });

  // If user is on profile page, render wishlist
  renderWishlist();

})();
