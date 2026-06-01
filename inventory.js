/**
 * Inventory Management Module
 */

const Inventory = {
    searchQuery: '',
    selectedCategory: 'All',
    editingProductId: null,

    init() {
        this.searchQuery = '';
        this.selectedCategory = 'All';
        this.editingProductId = null;
        this.renderCategoryFilter();
        this.renderCategoryDropdown();
        this.renderProductsTable();
        this.setupEventListeners();
    },

    setupEventListeners() {
        // Search Input
        const searchInput = document.getElementById('inventory-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase();
                this.renderProductsTable();
            });
        }

        // Category Filter
        const categoryFilter = document.getElementById('inventory-category-filter');
        if (categoryFilter) {
            categoryFilter.addEventListener('change', (e) => {
                this.selectedCategory = e.target.value;
                this.renderProductsTable();
            });
        }

        // Add Product Button
        const addBtn = document.getElementById('add-product-btn');
        if (addBtn) {
            addBtn.onclick = () => {
                this.openProductModal();
            };
        }

        // Product Form Submit
        const productForm = document.getElementById('product-form');
        if (productForm) {
            productForm.onsubmit = (e) => {
                e.preventDefault();
                this.saveProduct();
            };
        }

        // Add Category Quick Button
        const quickAddCatBtn = document.getElementById('quick-add-category');
        if (quickAddCatBtn) {
            quickAddCatBtn.onclick = () => {
                const newCat = prompt('Enter new category name:');
                if (newCat) {
                    const result = window.DB.saveCategory(newCat);
                    if (result) {
                        this.renderCategoryFilter();
                        this.renderCategoryDropdown();
                        // Also update POS categories if POS active
                        if (window.POS && typeof window.POS.renderCategories === 'function') {
                            window.POS.renderCategories();
                        }
                        window.App.showNotification('Category added successfully!', 'success');
                    } else {
                        window.App.showNotification('Category already exists or invalid!', 'warning');
                    }
                }
            };
        }

        // Action Buttons inside table (Edit / Delete)
        const tableBody = document.getElementById('inventory-table-body');
        if (tableBody) {
            tableBody.addEventListener('click', (e) => {
                const target = e.target;
                const row = target.closest('tr');
                if (!row) return;
                
                const id = row.dataset.id;
                
                if (target.classList.contains('edit-btn') || target.closest('.edit-btn')) {
                    this.openProductModal(id);
                } else if (target.classList.contains('delete-btn') || target.closest('.delete-btn')) {
                    this.deleteProduct(id);
                }
            });
        }
    },

    renderCategoryFilter() {
        const select = document.getElementById('inventory-category-filter');
        if (!select) return;

        const categories = window.DB.getCategories();
        let html = '<option value="All">All Categories</option>';
        categories.forEach(cat => {
            html += `<option value="${cat}">${cat}</option>`;
        });
        select.innerHTML = html;
        select.value = this.selectedCategory;
    },

    renderCategoryDropdown() {
        const select = document.getElementById('product-category');
        if (!select) return;

        const categories = window.DB.getCategories();
        let html = '<option value="" disabled selected>Select Category</option>';
        categories.forEach(cat => {
            html += `<option value="${cat}">${cat}</option>`;
        });
        select.innerHTML = html;
    },

    renderProductsTable() {
        const container = document.getElementById('inventory-table-body');
        if (!container) return;

        const products = window.DB.getProducts();
        const settings = window.DB.getSettings();

        // Filter
        const filtered = products.filter(p => {
            const matchesCategory = this.selectedCategory === 'All' || p.category === this.selectedCategory;
            const matchesSearch = p.name.toLowerCase().includes(this.searchQuery) ||
                                 p.category.toLowerCase().includes(this.searchQuery) ||
                                 (p.barcode && p.barcode.includes(this.searchQuery));
            return matchesCategory && matchesSearch;
        });

        if (filtered.length === 0) {
            container.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-muted py-4">
                        <i class="lucide-inbox font-2xl mb-1 d-block text-muted"></i>
                        No products found in inventory.
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        filtered.forEach(p => {
            const isLowStock = p.stock <= p.minStock;
            const isOutOfStock = p.stock === 0;
            
            let stockBadge = '';
            if (isOutOfStock) {
                stockBadge = `<span class="badge badge-danger">Out of Stock (0)</span>`;
            } else if (isLowStock) {
                stockBadge = `<span class="badge badge-warning">Low Stock (${p.stock})</span>`;
            } else {
                stockBadge = `<span class="badge badge-success">In Stock (${p.stock})</span>`;
            }

            html += `
                <tr class="${isOutOfStock ? 'row-out-of-stock' : isLowStock ? 'row-low-stock' : ''}" data-id="${p.id}">
                    <td><strong>${p.id}</strong></td>
                    <td>
                        <div class="product-info-cell">
                            <span class="product-name-txt">${p.name}</span>
                            <span class="product-barcode-txt text-muted font-xs">${p.barcode ? `Barcode: ${p.barcode}` : 'No Barcode'}</span>
                        </div>
                    </td>
                    <td><span class="category-tag">${p.category}</span></td>
                    <td><strong>${settings.currency}${p.price.toFixed(2)}</strong> <span class="text-muted font-xs">/ ${p.unit}</span></td>
                    <td>${settings.currency}${p.costPrice ? p.costPrice.toFixed(2) : '0.00'}</td>
                    <td>${stockBadge}</td>
                    <td>
                        <div class="table-actions">
                            <button class="action-btn edit-btn" title="Edit Product">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                            </button>
                            <button class="action-btn delete-btn" title="Delete Product">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });

        container.innerHTML = html;
    },

    openProductModal(productId = null) {
        const modal = document.getElementById('product-modal');
        if (!modal) return;

        const titleEl = document.getElementById('product-modal-title');
        const form = document.getElementById('product-form');
        
        form.reset();
        this.renderCategoryDropdown(); // refresh dropdown

        if (productId) {
            this.editingProductId = productId;
            if (titleEl) titleEl.innerText = 'Edit Product Details';
            
            const product = window.DB.getProductById(productId);
            if (product) {
                document.getElementById('product-name').value = product.name;
                document.getElementById('product-category').value = product.category;
                document.getElementById('product-price').value = product.price;
                document.getElementById('product-cost-price').value = product.costPrice || '';
                document.getElementById('product-stock').value = product.stock;
                document.getElementById('product-min-stock').value = product.minStock;
                document.getElementById('product-unit').value = product.unit;
                document.getElementById('product-barcode').value = product.barcode || '';
            }
        } else {
            this.editingProductId = null;
            if (titleEl) titleEl.innerText = 'Add New Grocery Product';
            document.getElementById('product-stock').value = '10'; // default
            document.getElementById('product-min-stock').value = '3'; // default
            document.getElementById('product-unit').value = 'kg'; // default
        }

        modal.classList.add('show');

        // Close logic
        const closeBtn = modal.querySelector('.modal-close');
        const cancelBtn = document.getElementById('product-cancel');
        const closeModal = () => { modal.classList.remove('show'); };
        
        if (closeBtn) closeBtn.onclick = closeModal;
        if (cancelBtn) cancelBtn.onclick = closeModal;
    },

    saveProduct() {
        const name = document.getElementById('product-name').value.trim();
        const category = document.getElementById('product-category').value;
        const price = parseFloat(document.getElementById('product-price').value);
        const costPrice = parseFloat(document.getElementById('product-cost-price').value) || 0;
        const stock = parseFloat(document.getElementById('product-stock').value);
        const minStock = parseFloat(document.getElementById('product-min-stock').value);
        const unit = document.getElementById('product-unit').value.trim();
        const barcode = document.getElementById('product-barcode').value.trim();

        if (!name || !category || isNaN(price) || isNaN(stock)) {
            window.App.showNotification('Please fill all required fields correctly!', 'danger');
            return;
        }

        // Validate barcode uniqueness if editing
        const products = window.DB.getProducts();
        if (barcode) {
            const duplicate = products.find(p => p.barcode === barcode && p.id !== this.editingProductId);
            if (duplicate) {
                window.App.showNotification(`Barcode is already in use by: ${duplicate.name}!`, 'danger');
                return;
            }
        }

        const productData = {
            name,
            category,
            price,
            costPrice,
            stock,
            minStock,
            unit,
            barcode: barcode || null
        };

        if (this.editingProductId) {
            productData.id = this.editingProductId;
        }

        window.DB.saveProduct(productData);
        
        document.getElementById('product-modal').classList.remove('show');
        window.App.showNotification(
            this.editingProductId ? 'Product updated successfully!' : 'Product added successfully!',
            'success'
        );

        this.renderProductsTable();
        
        // Refresh POS panels if active
        if (window.POS && typeof window.POS.init === 'function') {
            window.POS.renderProducts();
        }
        // Refresh dashboard if active
        if (window.Dashboard && typeof window.Dashboard.init === 'function') {
            window.Dashboard.init();
        }
    },

    deleteProduct(id) {
        const product = window.DB.getProductById(id);
        if (!product) return;

        if (confirm(`Are you sure you want to delete "${product.name}" from inventory?`)) {
            window.DB.deleteProduct(id);
            this.renderProductsTable();
            window.App.showNotification('Product removed from inventory.', 'success');
            
            // Sync modules
            if (window.POS && typeof window.POS.init === 'function') {
                window.POS.renderProducts();
            }
            if (window.Dashboard && typeof window.Dashboard.init === 'function') {
                window.Dashboard.init();
            }
        }
    }
};

window.Inventory = Inventory;
