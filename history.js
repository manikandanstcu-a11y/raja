/**
 * Sales History Module
 */

const History = {
    searchQuery: '',
    paymentFilter: 'All',
    dateFilter: 'All', // 'All', 'Today', 'Yesterday', 'Week', 'Month'

    init() {
        this.searchQuery = '';
        this.paymentFilter = 'All';
        this.dateFilter = 'All';
        this.renderHistoryTable();
        this.setupEventListeners();
    },

    setupEventListeners() {
        // Search Input
        const searchInput = document.getElementById('history-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchQuery = e.target.value.toLowerCase();
                this.renderHistoryTable();
            });
        }

        // Payment Method Filter
        const paymentFilter = document.getElementById('history-payment-filter');
        if (paymentFilter) {
            paymentFilter.addEventListener('change', (e) => {
                this.paymentFilter = e.target.value;
                this.renderHistoryTable();
            });
        }

        // Date Range Filter
        const dateFilter = document.getElementById('history-date-filter');
        if (dateFilter) {
            dateFilter.addEventListener('change', (e) => {
                this.dateFilter = e.target.value;
                this.renderHistoryTable();
            });
        }

        // Row interaction (view details)
        const tableBody = document.getElementById('history-table-body');
        if (tableBody) {
            tableBody.addEventListener('click', (e) => {
                const target = e.target;
                const row = target.closest('tr');
                if (!row) return;

                const invoiceNo = row.dataset.invoice;
                
                if (target.classList.contains('view-receipt-btn') || target.closest('.view-receipt-btn')) {
                    this.viewReceipt(invoiceNo);
                }
            });
        }
    },

    renderHistoryTable() {
        const container = document.getElementById('history-table-body');
        if (!container) return;

        const transactions = window.DB.getTransactions();
        const settings = window.DB.getSettings();

        // Sort by newest first
        const sorted = [...transactions].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        // Filter
        const filtered = sorted.filter(tx => {
            // Search match (invoice ID, customer name, customer phone)
            const searchLower = this.searchQuery;
            const matchesSearch = tx.id.toLowerCase().includes(searchLower) ||
                                 tx.customerName.toLowerCase().includes(searchLower) ||
                                 (tx.customerPhone && tx.customerPhone.includes(searchLower));
            
            // Payment match
            const matchesPayment = this.paymentFilter === 'All' || tx.paymentMethod === this.paymentFilter;

            // Date match
            let matchesDate = true;
            if (this.dateFilter !== 'All') {
                const txDate = new Date(tx.timestamp);
                const today = new Date();
                
                // Set times to midnight for accurate day boundary comparisons
                const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
                
                if (this.dateFilter === 'Today') {
                    matchesDate = txDate >= todayMidnight;
                } else if (this.dateFilter === 'Yesterday') {
                    const yesterdayMidnight = new Date(todayMidnight);
                    yesterdayMidnight.setDate(yesterdayMidnight.getDate() - 1);
                    matchesDate = txDate >= yesterdayMidnight && txDate < todayMidnight;
                } else if (this.dateFilter === 'Week') {
                    const sevenDaysAgo = new Date(todayMidnight);
                    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
                    matchesDate = txDate >= sevenDaysAgo;
                } else if (this.dateFilter === 'Month') {
                    const thirtyDaysAgo = new Date(todayMidnight);
                    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                    matchesDate = txDate >= thirtyDaysAgo;
                }
            }

            return matchesSearch && matchesPayment && matchesDate;
        });

        if (filtered.length === 0) {
            container.innerHTML = `
                <tr>
                    <td colspan="7" class="text-center text-muted py-4">
                        <i class="lucide-receipt font-2xl mb-1 d-block text-muted"></i>
                        No sales transactions recorded.
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        filtered.forEach(tx => {
            const dateStr = new Date(tx.timestamp).toLocaleString();
            
            let paymentBadge = '';
            if (tx.paymentMethod === 'Cash') {
                paymentBadge = `<span class="badge badge-success-outline">Cash</span>`;
            } else if (tx.paymentMethod === 'Card') {
                paymentBadge = `<span class="badge badge-blue-outline">Card</span>`;
            } else {
                paymentBadge = `<span class="badge badge-purple-outline">UPI</span>`;
            }

            // count items
            const itemCount = tx.items.reduce((sum, item) => sum + item.quantity, 0);

            html += `
                <tr data-invoice="${tx.id}">
                    <td><strong>${tx.id}</strong></td>
                    <td>${dateStr}</td>
                    <td>
                        <div class="customer-info-cell">
                            <span class="customer-name-txt">${tx.customerName}</span>
                            ${tx.customerPhone ? `<span class="customer-phone-txt text-muted font-xs">${tx.customerPhone}</span>` : ''}
                        </div>
                    </td>
                    <td>${itemCount} items</td>
                    <td>${paymentBadge}</td>
                    <td><strong>${settings.currency}${tx.total.toFixed(2)}</strong></td>
                    <td>
                        <button class="action-btn view-receipt-btn" title="View / Print Receipt">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                        </button>
                    </td>
                </tr>
            `;
        });

        container.innerHTML = html;
    },

    viewReceipt(invoiceNo) {
        const transactions = window.DB.getTransactions();
        const tx = transactions.find(t => t.id === invoiceNo);
        if (tx && window.POS && typeof window.POS.showReceiptModal === 'function') {
            window.POS.showReceiptModal(tx);
        } else {
            window.App.showNotification('Error loading receipt template!', 'danger');
        }
    }
};

window.History = History;
