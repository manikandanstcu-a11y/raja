/**
 * POS / Billing Module
 */

const POS = {
    cart: [],
    selectedCategory: 'All',
    searchQuery: '',

    init() {
        this.cart = [];
        this.selectedCategory = 'All';
        this.searchQuery = '';
        this.html5QrCode = null; // Scanner instance
        this.renderCategories();
        this.renderProducts();
        this.renderCart();
        this.setupEventListeners();
    },

    setupEventListeners() {
        // Search inputs
        const searchInput = document.getElementById('pos-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase();
                this.renderProducts();
            });
        }

        // Barcode reader simulation input
        const barcodeInput = document.getElementById('pos-barcode-input');
        if (barcodeInput) {
            barcodeInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    const barcode = barcodeInput.value.trim();
                    if (barcode) {
                        this.handleBarcodeScan(barcode);
                        barcodeInput.value = '';
                    }
                }
            });
        }

        // Cart adjustments listener
        const cartItemsContainer = document.getElementById('cart-items-list');
        if (cartItemsContainer) {
            cartItemsContainer.addEventListener('click', (e) => {
                const target = e.target;
                const itemRow = target.closest('.cart-item-row');
                if (!itemRow) return;
                
                const productId = itemRow.dataset.id;
                
                if (target.classList.contains('qty-btn') || target.closest('.qty-btn')) {
                    const btn = target.classList.contains('qty-btn') ? target : target.closest('.qty-btn');
                    const change = btn.classList.contains('plus') ? 1 : -1;
                    this.updateCartQuantity(productId, change);
                } else if (target.classList.contains('remove-cart-item') || target.closest('.remove-cart-item')) {
                    this.removeFromCart(productId);
                }
            });
        }

        // Discount inputs and toggles
        const discountInput = document.getElementById('pos-discount');
        if (discountInput) {
            discountInput.addEventListener('input', () => {
                this.updateTotals();
            });
        }
        
        const discountTypeSelect = document.getElementById('pos-discount-type');
        if (discountTypeSelect) {
            discountTypeSelect.addEventListener('change', () => {
                this.updateTotals();
            });
        }

        // Camera Webcam Scanner Button
        const cameraScanBtn = document.getElementById('pos-camera-scanner-btn');
        if (cameraScanBtn) {
            cameraScanBtn.onclick = () => {
                document.getElementById('camera-scanner-modal').classList.add('show');
                this.startCameraScanner();
            };
        }

        // Close Camera Modal
        const cameraCloseBtn = document.getElementById('camera-scanner-close');
        if (cameraCloseBtn) {
            cameraCloseBtn.onclick = () => {
                document.getElementById('camera-scanner-modal').classList.remove('show');
                this.stopCameraScanner();
            };
        }

        // Checkout Button
        const checkoutBtn = document.getElementById('checkout-btn');
        if (checkoutBtn) {
            checkoutBtn.onclick = () => {
                this.openCheckoutModal();
            };
        }

        // Clear Cart Button
        const clearCartBtn = document.getElementById('clear-cart-btn');
        if (clearCartBtn) {
            clearCartBtn.onclick = () => {
                this.cart = [];
                this.renderCart();
                this.renderProducts(); // Refresh badges
                window.App.showNotification('Cart cleared successfully!', 'info');
            };
        }
    },

    getCategoryEmoji(cat) {
        switch (cat) {
            case 'All': return '📁';
            case 'Grains & Flour': return '🌾';
            case 'Dairy & Eggs': return '🥛';
            case 'Fresh Produce': return '🍎';
            case 'Bakery & Bread': return '🍞';
            case 'Pantry Staples': return '🧂';
            case 'Beverages': return '🥤';
            case 'Snacks & Sweets': return '🍬';
            case 'Household & Personal Care': return '🧹';
            default: return '📦';
        }
    },

    renderCategories() {
        const container = document.getElementById('pos-category-filters');
        if (!container) return;

        const categories = window.DB.getCategories();
        
        let html = `<button class="category-chip ${this.selectedCategory === 'All' ? 'active' : ''}" data-category="All">📁 All Items</button>`;
        
        categories.forEach(cat => {
            const emoji = this.getCategoryEmoji(cat);
            html += `<button class="category-chip ${this.selectedCategory === cat ? 'active' : ''}" data-category="${cat}">${emoji} ${cat}</button>`;
        });

        container.innerHTML = html;

        // Add click events to category buttons
        const chips = container.querySelectorAll('.category-chip');
        chips.forEach(chip => {
            chip.onclick = (e) => {
                chips.forEach(c => c.classList.remove('active'));
                const btn = e.target.closest('.category-chip') || e.target;
                btn.classList.add('active');
                this.selectedCategory = btn.dataset.category;
                this.renderProducts();
            };
        });
    },

    renderQuickPicks() {
        const container = document.getElementById('pos-quick-picks');
        if (!container) return;

        const popularIds = ['prod_2', 'prod_3', 'prod_5', 'prod_7', 'prod_8'];
        const products = window.DB.getProducts();
        
        let html = `<div class="quick-picks-title">⭐ Frequent Items</div>`;
        let count = 0;
        
        popularIds.forEach(id => {
            const p = products.find(prod => prod.id === id);
            if (p && p.stock > 0) {
                count++;
                const cartItem = this.cart.find(c => c.productId === p.id);
                const cartQty = cartItem ? cartItem.quantity : 0;
                const emoji = this.getCategoryEmoji(p.category);
                
                html += `
                    <button class="quick-pick-btn" data-id="${p.id}">
                        <span>${emoji} ${p.name}</span>
                        ${cartQty > 0 ? `<span class="quick-pick-qty-badge">${cartQty}</span>` : ''}
                    </button>
                `;
            }
        });

        if (count === 0) {
            container.style.display = 'none';
        } else {
            container.style.display = 'flex';
            container.innerHTML = html;

            // Click handlers
            container.querySelectorAll('.quick-pick-btn').forEach(btn => {
                btn.onclick = () => {
                    this.addToCart(btn.dataset.id);
                };
            });
        }
    },

    renderProducts() {
        const container = document.getElementById('pos-products-grid');
        if (!container) return;

        const products = window.DB.getProducts();
        const settings = window.DB.getSettings();

        // Refresh Quick Picks badges in sync
        this.renderQuickPicks();

        // Filter products based on search and category
        const filtered = products.filter(p => {
            const matchesCategory = this.selectedCategory === 'All' || p.category === this.selectedCategory;
            const matchesSearch = p.name.toLowerCase().includes(this.searchQuery) || 
                                 (p.barcode && p.barcode.includes(this.searchQuery));
            return matchesCategory && matchesSearch;
        });

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="lucide-package-open text-muted font-3xl mb-2"></i>
                    <p>No products found matching filters</p>
                </div>
            `;
            return;
        }

        let html = '';
        filtered.forEach(p => {
            const isLowStock = p.stock <= p.minStock;
            const isOutOfStock = p.stock === 0;
            
            let stockBadge = '';
            if (isOutOfStock) {
                stockBadge = `<span class="badge badge-danger">Out of Stock</span>`;
            } else if (isLowStock) {
                stockBadge = `<span class="badge badge-warning">Low Stock (${p.stock} ${p.unit})</span>`;
            } else {
                stockBadge = `<span class="badge badge-success">Stock: ${p.stock} ${p.unit}</span>`;
            }

            // Find current quantity in shopping cart
            const cartItem = this.cart.find(item => item.productId === p.id);
            const cartQty = cartItem ? cartItem.quantity : 0;

            // Simple colored SVG fallback icons for categories
            const colorClass = this.getCategoryColorClass(p.category);

            html += `
                <div class="product-card ${isOutOfStock ? 'disabled' : ''}" data-id="${p.id}">
                    ${cartQty > 0 ? `<div class="product-card-badge">${cartQty}</div>` : ''}
                    <div class="product-card-icon ${colorClass}">
                        <span>${p.name.charAt(0)}</span>
                    </div>
                    <div class="product-card-details">
                        <span class="product-card-category">${p.category}</span>
                        <h4 class="product-card-title">${p.name}</h4>
                        <div class="product-card-meta">
                            <span class="product-card-price">${settings.currency}${p.price.toFixed(2)} / ${p.unit}</span>
                            ${stockBadge}
                        </div>
                    </div>
                    ${cartQty > 0 ? `
                    <div class="product-card-controls" onclick="event.stopPropagation();">
                        <button class="card-qty-btn card-minus" data-id="${p.id}">-</button>
                        <span class="card-qty-val">${cartQty}</span>
                        <button class="card-qty-btn card-plus" data-id="${p.id}">+</button>
                    </div>
                    ` : ''}
                </div>
            `;
        });

        container.innerHTML = html;

        // Click handler for product cards to add to cart
        const cards = container.querySelectorAll('.product-card');
        cards.forEach(card => {
            card.onclick = () => {
                const id = card.dataset.id;
                this.addToCart(id);
            };

            // Inline adjuster hooks
            const minusBtn = card.querySelector('.card-minus');
            const plusBtn = card.querySelector('.card-plus');
            
            if (minusBtn) {
                minusBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.updateCartQuantity(card.dataset.id, -1);
                };
            }
            if (plusBtn) {
                plusBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.updateCartQuantity(card.dataset.id, 1);
                };
            }
        });
    },

    getCategoryColorClass(cat) {
        switch (cat) {
            case 'Grains & Flour': return 'bg-amber';
            case 'Dairy & Eggs': return 'bg-cyan';
            case 'Fresh Produce': return 'bg-emerald';
            case 'Bakery & Bread': return 'bg-orange';
            case 'Pantry Staples': return 'bg-red';
            case 'Beverages': return 'bg-blue';
            case 'Snacks & Sweets': return 'bg-purple';
            case 'Household & Personal Care': return 'bg-slate';
            default: return 'bg-primary';
        }
    },

    addToCart(productId) {
        const product = window.DB.getProductById(productId);
        if (!product) return;

        if (product.stock === 0) {
            window.App.showNotification('Product is out of stock!', 'danger');
            return;
        }

        // Qty multiplier check
        const qtyMultiplierInput = document.getElementById('pos-qty-multiplier');
        const multiplier = qtyMultiplierInput ? Math.max(1, parseInt(qtyMultiplierInput.value) || 1) : 1;

        const existingCartItem = this.cart.find(item => item.productId === productId);
        if (existingCartItem) {
            const requestedQty = existingCartItem.quantity + multiplier;
            if (requestedQty > product.stock) {
                window.App.showNotification(`Cannot add. Only ${product.stock} ${product.unit} available in stock (You already have ${existingCartItem.quantity} in cart).`, 'warning');
                return;
            }
            existingCartItem.quantity = requestedQty;
            existingCartItem.total = existingCartItem.quantity * existingCartItem.price;
        } else {
            if (multiplier > product.stock) {
                window.App.showNotification(`Cannot add. Only ${product.stock} ${product.unit} available in stock.`, 'warning');
                return;
            }
            this.cart.push({
                productId: product.id,
                name: product.name,
                price: product.price,
                unit: product.unit,
                quantity: multiplier,
                total: product.price * multiplier
            });
        }

        // Reset Qty multiplier to 1 for next add
        if (qtyMultiplierInput) {
            qtyMultiplierInput.value = '1';
        }

        // Play scanner beep sound
        if (window.App && typeof window.App.playBeep === 'function') {
            window.App.playBeep(850, 0.07, 'sine');
        }

        this.renderCart();
        this.renderProducts(); // Refresh badges and quick picks on catalog cards
        
        // Bounce animation on cart items badge or item row if added
        const badge = document.getElementById('cart-items-count');
        if (badge) {
            badge.classList.add('bounce');
            setTimeout(() => badge.classList.remove('bounce'), 300);
        }
    },

    removeFromCart(productId) {
        this.cart = this.cart.filter(item => item.productId !== productId);
        this.renderCart();
        this.renderProducts();
    },

    updateCartQuantity(productId, change) {
        const product = window.DB.getProductById(productId);
        const cartItem = this.cart.find(item => item.productId === productId);
        if (!cartItem || !product) return;

        const newQty = cartItem.quantity + change;
        if (newQty <= 0) {
            this.removeFromCart(productId);
        } else {
            if (newQty > product.stock) {
                window.App.showNotification(`Only ${product.stock} ${product.unit} available in inventory.`, 'warning');
                return;
            }
            cartItem.quantity = newQty;
            cartItem.total = cartItem.quantity * cartItem.price;
            
            // Play quick adjustment beep
            if (window.App && typeof window.App.playBeep === 'function') {
                window.App.playBeep(change > 0 ? 950 : 750, 0.05);
            }

            this.renderCart();
            this.renderProducts(); // Refresh badges
        }
    },

    handleBarcodeScan(barcode) {
        const product = window.DB.getProductByBarcode(barcode);
        if (product) {
            this.addToCart(product.id);
            window.App.showNotification(`Added: ${product.name}`, 'success');
            
            // Play crisp scanner beep sound
            if (window.App && typeof window.App.playBeep === 'function') {
                window.App.playBeep(1100, 0.09, 'sine');
            }
        } else {
            window.App.showNotification(`No product found with barcode ${barcode}`, 'danger');
            
            // Play error buzzer
            if (window.App && typeof window.App.playBeep === 'function') {
                window.App.playBeep(250, 0.25, 'triangle');
            }
        }
    },

    renderCart() {
        const container = document.getElementById('cart-items-list');
        const countBadge = document.getElementById('cart-items-count');
        if (!container) return;

        // Update count badge
        const totalItemsCount = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        if (countBadge) countBadge.innerText = totalItemsCount;

        if (this.cart.length === 0) {
            container.innerHTML = `
                <div class="empty-cart-state">
                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="text-muted"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
                    <p class="text-muted mt-2">Shopping cart is empty.<br>Click items or scan barcodes to begin.</p>
                </div>
            `;
            
            const checkoutBtn = document.getElementById('checkout-btn');
            if (checkoutBtn) checkoutBtn.disabled = true;
            
            this.updateTotals();
            return;
        }

        const settings = window.DB.getSettings();
        let html = '';
        this.cart.forEach(item => {
            html += `
                <div class="cart-item-row" data-id="${item.productId}">
                    <div class="cart-item-info">
                        <span class="cart-item-name">${item.name}</span>
                        <span class="cart-item-price-unit">${settings.currency}${item.price.toFixed(2)} / ${item.unit}</span>
                    </div>
                    <div class="cart-item-qty">
                        <button class="qty-btn minus"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg></button>
                        <span class="qty-val">${item.quantity}</span>
                        <button class="qty-btn plus"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg></button>
                    </div>
                    <div class="cart-item-total">
                        <span>${settings.currency}${item.total.toFixed(2)}</span>
                    </div>
                    <button class="remove-cart-item" title="Remove Item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    </button>
                </div>
            `;
        });

        container.innerHTML = html;
        
        const checkoutBtn = document.getElementById('checkout-btn');
        if (checkoutBtn) checkoutBtn.disabled = false;

        this.updateTotals();
    },

    updateTotals() {
        const settings = window.DB.getSettings();
        
        const subtotal = this.cart.reduce((sum, item) => sum + item.total, 0);
        
        const discountInput = document.getElementById('pos-discount');
        const discountVal = discountInput ? parseFloat(discountInput.value) || 0 : 0;
        
        const discountTypeSelect = document.getElementById('pos-discount-type');
        const discountType = discountTypeSelect ? discountTypeSelect.value : 'percent';
        
        let discountAmount = 0;
        if (discountType === 'percent') {
            discountAmount = subtotal * (discountVal / 100);
        } else {
            discountAmount = discountVal; // flat cash discount
        }
        
        // GST Tax Rate completely removed (Set to 0%)
        const taxAmount = 0;
        const total = Math.max(0, subtotal - discountAmount);

        // Render calculations
        const subtotalEl = document.getElementById('summary-subtotal');
        const discountEl = document.getElementById('summary-discount');
        const totalEl = document.getElementById('summary-total');

        if (subtotalEl) subtotalEl.innerText = `${settings.currency}${subtotal.toFixed(2)}`;
        
        const discountRow = document.getElementById('summary-discount-row');
        if (discountAmount > 0) {
            if (discountEl) discountEl.innerText = `${settings.currency}${discountAmount.toFixed(2)}`;
            if (discountRow) discountRow.style.display = 'flex';
        } else {
            if (discountRow) discountRow.style.display = 'none';
        }
        
        if (totalEl) totalEl.innerText = `${settings.currency}${total.toFixed(2)}`;
    },

    openCheckoutModal() {
        if (this.cart.length === 0) return;

        const modal = document.getElementById('checkout-modal');
        if (!modal) return;

        // Compute checkout values
        const subtotal = this.cart.reduce((sum, item) => sum + item.total, 0);
        
        const discountInput = document.getElementById('pos-discount');
        const discountVal = discountInput ? parseFloat(discountInput.value) || 0 : 0;
        const discountTypeSelect = document.getElementById('pos-discount-type');
        const discountType = discountTypeSelect ? discountTypeSelect.value : 'percent';
        
        let discountAmount = 0;
        if (discountType === 'percent') {
            discountAmount = subtotal * (discountVal / 100);
        } else {
            discountAmount = discountVal;
        }

        const settings = window.DB.getSettings();
        const total = Math.max(0, subtotal - discountAmount);

        // Set amount payable in modal
        const modalTotalText = document.getElementById('checkout-modal-total');
        if (modalTotalText) modalTotalText.innerText = `${settings.currency}${total.toFixed(2)}`;

        // Cash calculations auto update
        const cashReceivedInput = document.getElementById('checkout-cash-received');
        const changeDueText = document.getElementById('checkout-change-due');
        
        if (cashReceivedInput) {
            cashReceivedInput.value = Math.ceil(total); // Autofill ceiling value
            const calculateChange = () => {
                const received = parseFloat(cashReceivedInput.value) || 0;
                const change = received - total;
                if (changeDueText) {
                    if (change >= 0) {
                        changeDueText.innerText = `${settings.currency}${change.toFixed(2)}`;
                        changeDueText.className = 'val text-success';
                    } else {
                        changeDueText.innerText = `Insufficient cash (${settings.currency}${Math.abs(change).toFixed(2)} short)`;
                        changeDueText.className = 'val text-danger';
                    }
                }
            };
            
            cashReceivedInput.oninput = calculateChange;
            calculateChange();
        }

        // Show checkout modal
        modal.classList.add('show');

        // Form Submit
        const checkoutForm = document.getElementById('checkout-form');
        checkoutForm.onsubmit = (e) => {
            e.preventDefault();
            this.processCheckout(total, subtotal, discountAmount);
        };

        // Close logic
        const closeBtn = modal.querySelector('.modal-close');
        const cancelBtn = document.getElementById('checkout-cancel');
        const closeModal = () => { modal.classList.remove('show'); };
        
        if (closeBtn) closeBtn.onclick = closeModal;
        if (cancelBtn) cancelBtn.onclick = closeModal;
    },

    processCheckout(total, subtotal, discount) {
        const paymentMethodEl = document.querySelector('input[name="payment_method"]:checked');
        const paymentMethod = paymentMethodEl ? paymentMethodEl.value : 'Cash';
        
        const customerName = document.getElementById('checkout-customer-name').value.trim();
        const customerPhone = document.getElementById('checkout-customer-phone').value.trim();

        // Check if cash received is sufficient
        if (paymentMethod === 'Cash') {
            const received = parseFloat(document.getElementById('checkout-cash-received').value) || 0;
            if (received < total) {
                window.App.showNotification('Cash received is less than total amount!', 'danger');
                return;
            }
        }

        // Build transaction (tax rate completely 0)
        const transaction = {
            items: this.cart.map(item => ({
                productId: item.productId,
                name: item.name,
                price: item.price,
                quantity: item.quantity,
                total: item.total
            })),
            subtotal,
            discount,
            tax: 0,
            total,
            paymentMethod,
            customerName: customerName || 'Walk-in Customer',
            customerPhone: customerPhone || ''
        };

        // Save Transaction & Deduct Inventory
        const savedTx = window.DB.addTransaction(transaction);

        // Hide checkout modal
        document.getElementById('checkout-modal').classList.remove('show');

        // Reset POS Form/inputs
        document.getElementById('checkout-form').reset();
        const discountInput = document.getElementById('pos-discount');
        if (discountInput) discountInput.value = '0';
        
        // Save current cart for receipt modal printing, then clear cart
        this.cart = [];
        this.renderCart();
        this.renderProducts(); // Refresh stock counts in POS product view

        // Sound effect - success register double chime
        if (window.App && typeof window.App.playBeep === 'function') {
            window.App.playBeep(700, 0.08);
            setTimeout(() => window.App.playBeep(1100, 0.12), 70);
        }

        // Notification success
        window.App.showNotification(`Sale recorded successfully! Invoice: ${savedTx.id}`, 'success');

        // Show Invoice Receipt Modal immediately for printing
        this.showReceiptModal(savedTx);

        // Refresh other views if loaded
        if (window.Dashboard && typeof window.Dashboard.init === 'function') {
            window.Dashboard.init();
        }
    },

    showReceiptModal(transaction) {
        const modal = document.getElementById('receipt-modal');
        if (!modal) return;

        const settings = window.DB.getSettings();
        
        // Populating receipt header
        const receiptHtml = `
            <div class="receipt-print-area">
                <div class="receipt-header">
                    <h2>${settings.shopName}</h2>
                    <p class="receipt-address">${settings.shopAddress}</p>
                    <p>Phone: ${settings.shopPhone}</p>
                    <div class="divider-dashed"></div>
                    <div class="receipt-info">
                        <div><strong>Invoice:</strong> ${transaction.id}</div>
                        <div><strong>Date:</strong> ${new Date(transaction.timestamp).toLocaleString()}</div>
                        <div><strong>Cashier:</strong> System Admin</div>
                        ${transaction.customerName ? `<div><strong>Customer:</strong> ${transaction.customerName} ${transaction.customerPhone ? `(${transaction.customerPhone})` : ''}</div>` : ''}
                    </div>
                </div>
                <div class="divider-dashed"></div>
                <table class="receipt-table">
                    <thead>
                        <tr>
                            <th>Item Description</th>
                            <th class="text-center">Qty</th>
                            <th class="text-right">Price</th>
                            <th class="text-right">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${transaction.items.map(item => `
                            <tr>
                                <td>${item.name}</td>
                                <td class="text-center">${item.quantity}</td>
                                <td class="text-right">${settings.currency}${item.price.toFixed(2)}</td>
                                <td class="text-right">${settings.currency}${item.total.toFixed(2)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div class="divider-dashed"></div>
                <div class="receipt-summary">
                    <div class="receipt-summary-row">
                        <span>Subtotal:</span>
                        <span>${settings.currency}${transaction.subtotal.toFixed(2)}</span>
                    </div>
                    ${transaction.discount > 0 ? `
                    <div class="receipt-summary-row text-success">
                        <span>Discount:</span>
                        <span>-${settings.currency}${transaction.discount.toFixed(2)}</span>
                    </div>` : ''}
                    <div class="divider-dashed"></div>
                    <div class="receipt-summary-row font-large font-bold">
                        <span>Grand Total:</span>
                        <span>${settings.currency}${transaction.total.toFixed(2)}</span>
                    </div>
                    <div class="receipt-summary-row font-bold mt-1">
                        <span>Paid Via:</span>
                        <span>${transaction.paymentMethod}</span>
                    </div>
                </div>
                <div class="divider-dashed"></div>
                <div class="receipt-footer">
                    <p>Thank You For Shopping With Us!</p>
                    <p>Powered by RetailPOS Software</p>
                </div>
            </div>
        `;

        const receiptContainer = document.getElementById('receipt-modal-content');
        if (receiptContainer) receiptContainer.innerHTML = receiptHtml;

        modal.classList.add('show');

        // Setup Print Button
        const printBtn = document.getElementById('receipt-print-btn');
        if (printBtn) {
            printBtn.onclick = () => {
                window.print();
            };
        }

        // Close Receipt
        const closeBtn = modal.querySelector('.modal-close');
        const doneBtn = document.getElementById('receipt-done-btn');
        const closeModal = () => { modal.classList.remove('show'); };
        
        if (closeBtn) closeBtn.onclick = closeModal;
        if (doneBtn) doneBtn.onclick = closeModal;
    },

    // --- WEBCAM BARCODE CAMERA SCANNER ---
    startCameraScanner() {
        const readerContainer = document.getElementById('camera-reader');
        if (!readerContainer) return;

        // Clean any running scanners first
        this.stopCameraScanner();

        this.html5QrCode = new Html5Qrcode("camera-reader");
        
        // Scan config layout
        const config = { 
            fps: 15, 
            qrbox: (width, height) => {
                // Wide rectangular box perfect for standard linear barcodes
                const boxWidth = Math.min(width * 0.75, 300);
                const boxHeight = Math.min(height * 0.35, 120);
                return { width: boxWidth, height: boxHeight };
            }
        };

        this.html5QrCode.start(
            { facingMode: "environment" },
            config,
            (decodedText, decodedResult) => {
                // Scan success
                this.handleBarcodeScan(decodedText);
                this.stopCameraScanner();
                document.getElementById('camera-scanner-modal').classList.remove('show');
            },
            (errorMessage) => {
                // parse errors are normal and happen constantly, do not log or sound
            }
        ).catch(err => {
            window.App.showNotification("Camera permission or initialization error: " + err, "danger");
            document.getElementById('camera-scanner-modal').classList.remove('show');
        });
    },

    stopCameraScanner() {
        if (this.html5QrCode && this.html5QrCode.isScanning) {
            this.html5QrCode.stop().then(() => {
                this.html5QrCode = null;
            }).catch(err => console.log("Webcam stop error: ", err));
        }
    }
};

window.POS = POS;
