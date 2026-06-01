/**
 * Grocery Billing & Inventory Database Layer using localStorage
 */

const STORAGE_KEYS = {
    PRODUCTS: 'grocery_pos_products',
    TRANSACTIONS: 'grocery_pos_transactions',
    CATEGORIES: 'grocery_pos_categories',
    SETTINGS: 'grocery_pos_settings'
};

const DEFAULT_CATEGORIES = [
    'Grains & Flour',
    'Dairy & Eggs',
    'Fresh Produce',
    'Bakery & Bread',
    'Pantry Staples',
    'Beverages',
    'Snacks & Sweets',
    'Household & Personal Care'
];

const DEFAULT_PRODUCTS = [
    { id: 'prod_1', name: 'Premium Basmati Rice', category: 'Grains & Flour', price: 110, costPrice: 85, stock: 50, minStock: 10, unit: 'kg', barcode: '8901234567890' },
    { id: 'prod_2', name: 'Fresh Whole Milk', category: 'Dairy & Eggs', price: 60, costPrice: 48, stock: 30, minStock: 5, unit: 'L', barcode: '8901234567891' },
    { id: 'prod_3', name: 'Whole Wheat Bread', category: 'Bakery & Bread', price: 45, costPrice: 32, stock: 20, minStock: 4, unit: 'pack', barcode: '8901234567892' },
    { id: 'prod_4', name: 'Salted Butter', category: 'Dairy & Eggs', price: 55, costPrice: 42, stock: 25, minStock: 5, unit: '100g', barcode: '8901234567893' },
    { id: 'prod_5', name: 'Organic Red Apples', category: 'Fresh Produce', price: 180, costPrice: 130, stock: 40, minStock: 8, unit: 'kg', barcode: '8901234567894' },
    { id: 'prod_6', name: 'Fresh Banana', category: 'Fresh Produce', price: 60, costPrice: 40, stock: 45, minStock: 10, unit: 'doz', barcode: '8901234567895' },
    { id: 'prod_7', name: 'Farm Fresh Eggs', category: 'Dairy & Eggs', price: 80, costPrice: 60, stock: 60, minStock: 12, unit: 'doz', barcode: '8901234567896' },
    { id: 'prod_8', name: 'Refined White Sugar', category: 'Pantry Staples', price: 48, costPrice: 38, stock: 100, minStock: 15, unit: 'kg', barcode: '8901234567897' },
    { id: 'prod_9', name: 'Iodized Table Salt', category: 'Pantry Staples', price: 25, costPrice: 18, stock: 80, minStock: 10, unit: 'kg', barcode: '8901234567898' },
    { id: 'prod_10', name: 'Sunflower Cooking Oil', category: 'Pantry Staples', price: 140, costPrice: 115, stock: 35, minStock: 6, unit: 'L', barcode: '8901234567899' },
    { id: 'prod_11', name: 'Chana Dal (Chickpeas)', category: 'Grains & Flour', price: 90, costPrice: 70, stock: 30, minStock: 8, unit: 'kg', barcode: '8901234567900' },
    { id: 'prod_12', name: 'Fresh Potatoes', category: 'Fresh Produce', price: 30, costPrice: 20, stock: 120, minStock: 20, unit: 'kg', barcode: '8901234567901' },
    { id: 'prod_13', name: 'Red Onions', category: 'Fresh Produce', price: 40, costPrice: 28, stock: 100, minStock: 20, unit: 'kg', barcode: '8901234567902' },
    { id: 'prod_14', name: 'Ripe Tomatoes', category: 'Fresh Produce', price: 50, costPrice: 35, stock: 80, minStock: 15, unit: 'kg', barcode: '8901234567903' }
];

const DEFAULT_SETTINGS = {
    shopName: 'GreenGrocer Supermarket',
    shopAddress: '123 Fresh Lane, Market District, NY',
    shopPhone: '+1 (555) 123-4567',
    taxRate: 0, // Tax/GST removed by default
    currency: '₹', // Currency symbol
    invoicePrefix: 'INV-'
};

const DB = {
    init() {
        if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
            localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(DEFAULT_PRODUCTS));
        }
        if (!localStorage.getItem(STORAGE_KEYS.CATEGORIES)) {
            localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
        }
        if (!localStorage.getItem(STORAGE_KEYS.TRANSACTIONS)) {
            localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
        }
        if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
        }
    },

    // --- PRODUCTS ---
    getProducts() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.PRODUCTS)) || [];
    },

    getProductById(id) {
        return this.getProducts().find(p => p.id === id);
    },

    getProductByBarcode(barcode) {
        if (!barcode) return null;
        return this.getProducts().find(p => p.barcode === barcode.trim());
    },

    saveProduct(product) {
        const products = this.getProducts();
        if (product.id) {
            // Edit existing
            const index = products.findIndex(p => p.id === product.id);
            if (index !== -1) {
                products[index] = { ...products[index], ...product };
            }
        } else {
            // Create new
            product.id = 'prod_' + Date.now();
            products.push(product);
        }
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
        return product;
    },

    deleteProduct(id) {
        let products = this.getProducts();
        products = products.filter(p => p.id !== id);
        localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    },

    updateStock(productId, qtyChange) {
        const products = this.getProducts();
        const index = products.findIndex(p => p.id === productId);
        if (index !== -1) {
            products[index].stock = Math.max(0, products[index].stock + qtyChange);
            localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
            return products[index];
        }
        return null;
    },

    // --- CATEGORIES ---
    getCategories() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.CATEGORIES)) || [];
    },

    saveCategory(categoryName) {
        const categories = this.getCategories();
        const trimmed = categoryName.trim();
        if (trimmed && !categories.includes(trimmed)) {
            categories.push(trimmed);
            localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
            return true;
        }
        return false;
    },

    // --- TRANSACTIONS ---
    getTransactions() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS)) || [];
    },

    addTransaction(transaction) {
        const transactions = this.getTransactions();
        
        // Generate Invoice Number
        const settings = this.getSettings();
        const year = new Date().getFullYear();
        const count = transactions.length + 1;
        const invoiceNo = `${settings.invoicePrefix}${year}${String(count).padStart(5, '0')}`;
        
        const finalTx = {
            id: invoiceNo,
            timestamp: new Date().toISOString(),
            ...transaction
        };
        
        transactions.push(finalTx);
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));

        // Deduct products stocks
        finalTx.items.forEach(item => {
            this.updateStock(item.productId, -item.quantity);
        });

        return finalTx;
    },

    // --- SETTINGS ---
    getSettings() {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS)) || DEFAULT_SETTINGS;
    },

    saveSettings(settings) {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    },

    // --- DATABASE BACKUP / IMPORT ---
    exportDatabase() {
        const database = {
            products: this.getProducts(),
            categories: this.getCategories(),
            transactions: this.getTransactions(),
            settings: this.getSettings()
        };
        return JSON.stringify(database, null, 2);
    },

    importDatabase(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            if (data.products && Array.isArray(data.products)) {
                localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(data.products));
            }
            if (data.categories && Array.isArray(data.categories)) {
                localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(data.categories));
            }
            if (data.transactions && Array.isArray(data.transactions)) {
                localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(data.transactions));
            }
            if (data.settings) {
                localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(data.settings));
            }
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    }
};

// Initialize DB immediately
DB.init();

// Export to window object
window.DB = DB;
