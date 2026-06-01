/**
 * Main Application Orchestrator
 */

const App = {
    activeTab: 'dashboard',

    init() {
        this.setupNavigation();
        this.setupSettingsForm();
        this.setupBackupRestore();
        this.startClock();
        this.loadSettingsToUI();
        this.setupKeyboardShortcuts();
        
        // Initialize active module
        this.switchTab('dashboard');
    },

    setupNavigation() {
        const navItems = document.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            item.onclick = (e) => {
                const button = e.target.closest('.nav-item');
                if (!button) return;
                
                navItems.forEach(btn => btn.classList.remove('active'));
                button.classList.add('active');
                
                const tabName = button.dataset.tab;
                this.switchTab(tabName);
            };
        });
    },

    switchTab(tabId) {
        this.activeTab = tabId;

        // Toggle active views
        const views = document.querySelectorAll('.workspace-view');
        views.forEach(v => v.classList.remove('active'));

        const targetView = document.getElementById(`view-view-${tabId}`) || document.getElementById(`view-${tabId}`);
        if (targetView) targetView.classList.add('active');

        // Update Title in Header
        const titleMap = {
            'dashboard': 'Dashboard Overview',
            'pos': 'Point of Sale (POS) Billing',
            'inventory': 'Product Inventory Catalog',
            'history': 'Sales Transaction History',
            'settings': 'POS System Settings'
        };
        const titleEl = document.getElementById('view-title');
        if (titleEl) titleEl.innerText = titleMap[tabId] || 'Grocery RetailPOS';

        // Trigger module specific initializations
        this.refreshActiveModule(tabId);
    },

    refreshActiveModule(tabId) {
        switch (tabId) {
            case 'dashboard':
                if (window.Dashboard && typeof window.Dashboard.init === 'function') {
                    window.Dashboard.init();
                }
                break;
            case 'pos':
                if (window.POS && typeof window.POS.init === 'function') {
                    window.POS.init();
                }
                // Auto focus barcode or search
                setTimeout(() => {
                    const searchInput = document.getElementById('pos-search');
                    if (searchInput) searchInput.focus();
                }, 100);
                break;
            case 'inventory':
                if (window.Inventory && typeof window.Inventory.init === 'function') {
                    window.Inventory.init();
                }
                break;
            case 'history':
                if (window.History && typeof window.History.init === 'function') {
                    window.History.init();
                }
                break;
            case 'settings':
                this.loadSettingsToUI();
                break;
        }
    },

    startClock() {
        const timeEl = document.getElementById('nav-time-ticker');
        const dateEl = document.getElementById('nav-date-ticker');

        const updateTime = () => {
            const now = new Date();
            if (timeEl) {
                timeEl.innerText = now.toLocaleTimeString(undefined, {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true
                });
            }
            if (dateEl) {
                dateEl.innerText = now.toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: '2-digit',
                    year: 'numeric'
                });
            }
        };

        updateTime();
        setInterval(updateTime, 1000);
    },

    loadSettingsToUI() {
        const settings = window.DB.getSettings();
        
        // Update header shop badge
        const headerBadge = document.getElementById('header-shop-name');
        if (headerBadge) headerBadge.innerText = settings.shopName;

        // Update tax label in POS cart pane
        const taxLabel = document.getElementById('tax-label-percent');
        if (taxLabel) taxLabel.innerText = `GST / Sales Tax (${settings.taxRate}%):`;

        // If settings tab is active, load fields
        if (this.activeTab === 'settings') {
            document.getElementById('settings-shop-name').value = settings.shopName;
            document.getElementById('settings-shop-address').value = settings.shopAddress;
            document.getElementById('settings-shop-phone').value = settings.shopPhone;
            document.getElementById('settings-currency').value = settings.currency;
            document.getElementById('settings-tax').value = settings.taxRate;
            document.getElementById('settings-prefix').value = settings.invoicePrefix;
        }
    },

    setupSettingsForm() {
        const form = document.getElementById('settings-form');
        if (!form) return;

        form.onsubmit = (e) => {
            e.preventDefault();

            const updatedSettings = {
                shopName: document.getElementById('settings-shop-name').value.trim(),
                shopAddress: document.getElementById('settings-shop-address').value.trim(),
                shopPhone: document.getElementById('settings-shop-phone').value.trim(),
                currency: document.getElementById('settings-currency').value.trim(),
                taxRate: parseFloat(document.getElementById('settings-tax').value) || 0,
                invoicePrefix: document.getElementById('settings-prefix').value.trim()
            };

            window.DB.saveSettings(updatedSettings);
            this.loadSettingsToUI();
            this.showNotification('POS Settings updated successfully!', 'success');
        };
    },

    setupBackupRestore() {
        // Export DB Button
        const exportBtn = document.getElementById('backup-export-btn');
        if (exportBtn) {
            exportBtn.onclick = () => {
                const dbJson = window.DB.exportDatabase();
                const settings = window.DB.getSettings();
                const blob = new Blob([dbJson], { type: 'application/json' });
                
                // Create temp download link
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                const safeName = settings.shopName.toLowerCase().replace(/[^a-z0-9]/g, '_');
                link.download = `${safeName}_backup_${new Date().toISOString().split('T')[0]}.json`;
                
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                this.showNotification('Backup downloaded successfully!', 'success');
            };
        }

        // Import DB File Picker
        const importInput = document.getElementById('backup-import-input');
        if (importInput) {
            importInput.onchange = (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const reader = new FileReader();
                reader.onload = (evt) => {
                    const jsonString = evt.target.result;
                    const result = window.DB.importDatabase(jsonString);
                    if (result.success) {
                        this.loadSettingsToUI();
                        this.refreshActiveModule(this.activeTab);
                        this.showNotification('Database successfully restored!', 'success');
                    } else {
                        this.showNotification('Restore failed: ' + result.error, 'danger');
                    }
                    importInput.value = ''; // Reset input
                };
                reader.readAsText(file);
            };
        }
    },

    playBeep(frequency = 800, duration = 0.08, type = 'sine') {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            
            const audioCtx = new AudioContextClass();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            
            oscillator.type = type;
            oscillator.frequency.value = frequency;
            
            // Adjust volume & smooth fade out
            gainNode.gain.setValueAtTime(0.04, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);
            
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            oscillator.start();
            oscillator.stop(audioCtx.currentTime + duration);
        } catch (e) {
            console.log("AudioContext blocked or not supported: " + e.message);
        }
    },

    setupKeyboardShortcuts() {
        window.addEventListener('keydown', (e) => {
            const activeTag = document.activeElement.tagName.toLowerCase();
            const isInputActive = activeTag === 'input' || activeTag === 'select' || activeTag === 'textarea';

            // Navigation Hotkeys: F1 to F5 (always triggerable)
            if (e.key === 'F1') {
                e.preventDefault();
                this.switchTab('dashboard');
                const navItems = document.querySelectorAll('.nav-item');
                navItems.forEach(b => b.classList.toggle('active', b.dataset.tab === 'dashboard'));
            } else if (e.key === 'F2') {
                e.preventDefault();
                this.switchTab('pos');
                const navItems = document.querySelectorAll('.nav-item');
                navItems.forEach(b => b.classList.toggle('active', b.dataset.tab === 'pos'));
            } else if (e.key === 'F3') {
                e.preventDefault();
                this.switchTab('inventory');
                const navItems = document.querySelectorAll('.nav-item');
                navItems.forEach(b => b.classList.toggle('active', b.dataset.tab === 'inventory'));
            } else if (e.key === 'F4') {
                e.preventDefault();
                this.switchTab('history');
                const navItems = document.querySelectorAll('.nav-item');
                navItems.forEach(b => b.classList.toggle('active', b.dataset.tab === 'history'));
            } else if (e.key === 'F5') {
                // Do not prevent default for F5, let cashier reload page if needed.
                // We map settings to F6 instead if needed, or Alt+G.
            }

            // Alt Key Combos for Cashier efficiency
            if (e.altKey) {
                if (e.key.toLowerCase() === 's') {
                    e.preventDefault();
                    this.switchTab('pos');
                    // Focus barcode scan input
                    const barcodeInput = document.getElementById('pos-barcode-input');
                    if (barcodeInput) barcodeInput.focus();
                } else if (e.key.toLowerCase() === 'p') {
                    e.preventDefault();
                    this.switchTab('pos');
                    // Focus text search input
                    const searchInput = document.getElementById('pos-search');
                    if (searchInput) searchInput.focus();
                } else if (e.key.toLowerCase() === 'c') {
                    e.preventDefault();
                    if (this.activeTab === 'pos' && window.POS) {
                        const clearCartBtn = document.getElementById('clear-cart-btn');
                        if (clearCartBtn && !clearCartBtn.disabled) clearCartBtn.click();
                    }
                } else if (e.key.toLowerCase() === 'b') {
                    e.preventDefault();
                    if (this.activeTab === 'pos' && window.POS) {
                        const checkoutBtn = document.getElementById('checkout-btn');
                        if (checkoutBtn && !checkoutBtn.disabled) checkoutBtn.click();
                    }
                } else if (e.key.toLowerCase() === 'd') {
                    e.preventDefault();
                    if (this.activeTab === 'pos') {
                        const discountInput = document.getElementById('pos-discount');
                        if (discountInput) discountInput.focus();
                    }
                }
            }

            // Close modals on Escape
            if (e.key === 'Escape') {
                const openModals = document.querySelectorAll('.modal-overlay.show');
                openModals.forEach(m => {
                    m.classList.remove('show');
                    // Stop camera scan if camera modal was closed
                    if (m.id === 'camera-scanner-modal' && window.POS && typeof window.POS.stopCameraScanner === 'function') {
                        window.POS.stopCameraScanner();
                    }
                });
            }
        });
    },

    showNotification(message, type = 'success') {
        const container = document.getElementById('toast-container');
        if (!container) return;

        // Custom notification component
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let iconHtml = '';
        if (type === 'success') {
            iconHtml = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>`;
        } else if (type === 'warning') {
            iconHtml = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-warning)" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
        } else if (type === 'danger') {
            iconHtml = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-danger)" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
        } else {
            iconHtml = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-info)" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
        }

        toast.innerHTML = `
            ${iconHtml}
            <span class="toast-message">${message}</span>
        `;

        container.appendChild(toast);

        // Auto remove animation timer
        setTimeout(() => {
            toast.classList.add('hide');
            toast.addEventListener('animationend', () => {
                toast.remove();
            });
        }, 3500);
    }
};

// Initialize app when DOM is fully ready
document.addEventListener('DOMContentLoaded', () => {
    window.App = App;
    App.init();
});
