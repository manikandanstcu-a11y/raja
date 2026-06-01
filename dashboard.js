/**
 * Dashboard & Analytics Module
 */

const Dashboard = {
    init() {
        this.renderStats();
        this.renderLowStockWarnings();
        this.renderSalesChart();
    },

    renderStats() {
        const transactions = window.DB.getTransactions();
        const products = window.DB.getProducts();
        const settings = window.DB.getSettings();

        const todayStr = new Date().toDateString();
        
        let todaySales = 0;
        let totalProfit = 0;
        let todayCount = 0;
        
        transactions.forEach(tx => {
            const txDate = new Date(tx.timestamp);
            const isToday = txDate.toDateString() === todayStr;

            if (isToday) {
                todaySales += tx.total;
                todayCount += 1;
            }

            // Calculate profit for this transaction
            tx.items.forEach(item => {
                const prod = products.find(p => p.id === item.productId);
                const cost = prod ? prod.costPrice : item.price * 0.7; // default fallback cost is 70% of price
                const profitPerUnit = item.price - cost;
                totalProfit += profitPerUnit * item.quantity;
            });
        });

        // Stock metrics
        let totalStockValue = 0;
        let lowStockCount = 0;
        let outOfStockCount = 0;

        products.forEach(p => {
            totalStockValue += p.stock * p.price;
            if (p.stock === 0) {
                outOfStockCount += 1;
            } else if (p.stock <= p.minStock) {
                lowStockCount += 1;
            }
        });

        // Set content
        const todaySalesEl = document.getElementById('stat-today-sales');
        const todayCountEl = document.getElementById('stat-today-count');
        const profitEl = document.getElementById('stat-net-profit');
        const inventoryValueEl = document.getElementById('stat-inventory-value');
        const lowStockEl = document.getElementById('stat-low-stock-count');
        const outStockEl = document.getElementById('stat-out-stock-count');

        if (todaySalesEl) todaySalesEl.innerText = `${settings.currency}${todaySales.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        if (todayCountEl) todayCountEl.innerText = `${todayCount} Bills`;
        if (profitEl) profitEl.innerText = `${settings.currency}${totalProfit.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        if (inventoryValueEl) inventoryValueEl.innerText = `${settings.currency}${totalStockValue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
        if (lowStockEl) lowStockEl.innerText = lowStockCount;
        if (outStockEl) outStockEl.innerText = outOfStockCount;
    },

    renderLowStockWarnings() {
        const container = document.getElementById('dashboard-low-stock-list');
        if (!container) return;

        const products = window.DB.getProducts();
        
        // Find products where stock is <= minStock
        const lowStockProducts = products
            .filter(p => p.stock <= p.minStock)
            .sort((a, b) => a.stock - b.stock); // Out of stock first

        if (lowStockProducts.length === 0) {
            container.innerHTML = `
                <div class="empty-dashboard-list">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-success"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    <p class="text-success font-sm mt-1">All products are well stocked!</p>
                </div>
            `;
            return;
        }

        let html = '';
        lowStockProducts.slice(0, 5).forEach(p => {
            const isOutOfStock = p.stock === 0;
            html += `
                <div class="low-stock-item ${isOutOfStock ? 'out-of-stock-alert' : ''}">
                    <div class="low-stock-info">
                        <span class="low-stock-name">${p.name}</span>
                        <span class="low-stock-cat text-muted font-xs">${p.category}</span>
                    </div>
                    <div class="low-stock-val">
                        <span class="badge ${isOutOfStock ? 'badge-danger' : 'badge-warning'}">${p.stock} ${p.unit} remaining</span>
                    </div>
                </div>
            `;
        });

        if (lowStockProducts.length > 5) {
            html += `
                <div class="low-stock-more text-center mt-2">
                    <button class="btn btn-text text-primary font-xs" id="dashboard-view-all-inventory-btn">View All ${lowStockProducts.length} Items</button>
                </div>
            `;
        }

        container.innerHTML = html;

        // View All button hook
        const viewAllBtn = document.getElementById('dashboard-view-all-inventory-btn');
        if (viewAllBtn) {
            viewAllBtn.onclick = () => {
                if (window.App && typeof window.App.switchTab === 'function') {
                    window.App.switchTab('inventory');
                    
                    // Pre-fill filter to show low stocks or categories
                    const catFilter = document.getElementById('inventory-category-filter');
                    if (catFilter) {
                        catFilter.value = 'All';
                        if (window.Inventory && typeof window.Inventory.init === 'function') {
                            window.Inventory.selectedCategory = 'All';
                            window.Inventory.renderProductsTable();
                        }
                    }
                }
            };
        }
    },

    renderSalesChart() {
        const container = document.getElementById('sales-chart-container');
        if (!container) return;

        const transactions = window.DB.getTransactions();
        const settings = window.DB.getSettings();

        // Calculate sales for the last 7 days
        const labels = [];
        const data = [];
        const daysToCount = 7;

        for (let i = daysToCount - 1; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            
            // Format: "Mon", "Tue" etc.
            const label = date.toLocaleDateString(undefined, { weekday: 'short' });
            labels.push(label);

            // Sum totals for this date
            const dateStr = date.toDateString();
            const daySales = transactions
                .filter(tx => new Date(tx.timestamp).toDateString() === dateStr)
                .reduce((sum, tx) => sum + tx.total, 0);

            data.push(daySales);
        }

        // Draw custom responsive SVG line chart
        const width = 500;
        const height = 180;
        const padding = { top: 20, right: 20, bottom: 30, left: 45 };

        const maxVal = Math.max(...data, 100) * 1.1; // Add 10% headroom

        // Chart calculations
        const points = [];
        const chartW = width - padding.left - padding.right;
        const chartH = height - padding.top - padding.bottom;

        data.forEach((val, i) => {
            const x = padding.left + (i / (daysToCount - 1)) * chartW;
            const y = padding.top + chartH - (val / maxVal) * chartH;
            points.push({ x, y, val });
        });

        // Build SVG Elements
        let gridLines = '';
        const gridSteps = 4;
        for (let i = 0; i <= gridSteps; i++) {
            const yVal = (i / gridSteps) * maxVal;
            const y = padding.top + chartH - (i / gridSteps) * chartH;
            // horizontal line
            gridLines += `<line x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-width="1" />`;
            // label
            gridLines += `<text x="${padding.left - 8}" y="${y + 4}" fill="#71717a" font-size="9" text-anchor="end">${settings.currency}${Math.round(yVal)}</text>`;
        }

        // Create Path commands for smooth bezier curve or standard line
        let pathD = '';
        let areaD = `M ${padding.left} ${padding.top + chartH} `;
        
        points.forEach((pt, i) => {
            if (i === 0) {
                pathD += `M ${pt.x} ${pt.y} `;
                areaD += `L ${pt.x} ${pt.y} `;
            } else {
                // Bezier curve approximation
                const prev = points[i - 1];
                const cpX1 = prev.x + (pt.x - prev.x) / 2;
                const cpY1 = prev.y;
                const cpX2 = prev.x + (pt.x - prev.x) / 2;
                const cpY2 = pt.y;
                
                pathD += `C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${pt.x} ${pt.y} `;
                areaD += `C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${pt.x} ${pt.y} `;
            }
        });
        
        areaD += `L ${points[points.length - 1].x} ${padding.top + chartH} Z`;

        // Interactive dots and x-axis labels
        let dots = '';
        let xLabels = '';
        points.forEach((pt, i) => {
            dots += `
                <g class="chart-point-group">
                    <circle cx="${pt.x}" cy="${pt.y}" r="4" fill="var(--color-primary)" stroke="var(--color-bg-card)" stroke-width="1.5" />
                    <circle cx="${pt.x}" cy="${pt.y}" r="8" fill="var(--color-primary)" opacity="0" class="hover-trigger" style="cursor:pointer;" />
                    <g class="chart-tooltip">
                        <rect x="${pt.x - 35}" y="${pt.y - 28}" width="70" height="20" rx="4" fill="rgba(9,9,11,0.95)" stroke="rgba(255,255,255,0.15)" stroke-width="0.5" />
                        <text x="${pt.x}" y="${pt.y - 15}" fill="#ffffff" font-size="9" text-anchor="middle" font-weight="600">${settings.currency}${pt.val.toFixed(0)}</text>
                    </g>
                </g>
            `;
            // Label
            xLabels += `<text x="${pt.x}" y="${height - 10}" fill="#71717a" font-size="10" text-anchor="middle">${labels[i]}</text>`;
        });

        const svgHtml = `
            <svg viewBox="0 0 ${width} ${height}" class="sales-svg-chart">
                <defs>
                    <linearGradient id="chart-area-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="var(--color-primary)" stop-opacity="0.25"/>
                        <stop offset="100%" stop-color="var(--color-primary)" stop-opacity="0.00"/>
                    </linearGradient>
                </defs>
                ${gridLines}
                <path d="${areaD}" fill="url(#chart-area-grad)" />
                <path d="${pathD}" fill="none" stroke="var(--color-primary)" stroke-width="2.5" stroke-linecap="round" />
                ${dots}
                ${xLabels}
            </svg>
        `;

        container.innerHTML = svgHtml;
    }
};

window.Dashboard = Dashboard;
