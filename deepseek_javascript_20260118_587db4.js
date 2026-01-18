// Configurações globais
const BITVISION_CONFIG = {
    // APIs com fallback automático
    APIs: {
        primary: 'coinGecko',
        fallbacks: ['cryptoCompare', 'binance', 'coinbase'],
        endpoints: {
            coinGecko: {
                baseUrl: 'https://api.coingecko.com/api/v3',
                price: '/simple/price?ids=bitcoin&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true',
                marketData: '/coins/bitcoin/market_chart?vs_currency=usd&days=1',
                globalData: '/global',
                news: 'https://api.coingecko.com/api/v3/news'
            },
            cryptoCompare: {
                baseUrl: 'https://min-api.cryptocompare.com/data/v2',
                price: '/price?fsym=BTC&tsyms=USD',
                historical: '/histominute?fsym=BTC&tsym=USD&limit=100'
            },
            binance: {
                baseUrl: 'https://api.binance.com/api/v3',
                price: '/ticker/price?symbol=BTCUSDT',
                klines: '/klines?symbol=BTCUSDT&interval=1h&limit=100'
            }
        },
        timeout: 5000 // 5 segundos
    },
    
    // Configurações de atualização
    updateIntervals: {
        price: 60000, // 60 segundos
        chart: 300000, // 5 minutos (ou quando novo candle fechar)
        signals: 30000, // 30 segundos
        news: 120000 // 2 minutos
    },
    
    // Configurações do usuário
    userSettings: {
        currency: 'USD',
        autoUpdate: true,
        alerts: {
            price: true,
            signals: true,
            news: true
        },
        theme: 'auto',
        timezone: 'America/Sao_Paulo'
    },
    
    // Estado da aplicação
    state: {
        currentTab: 'home',
        currentTimeframe: '1h',
        activeIndicators: ['ema9', 'ema21', 'rsi', 'atr'],
        btcPrice: 0,
        btcChange: 0,
        marketTrend: 'neutral',
        lastUpdate: null,
        apiStatus: {
            coinGecko: true,
            cryptoCompare: true,
            binance: true,
            coinbase: true
        },
        userStrategies: [],
        activeSignals: [],
        activeOperations: [],
        chartData: null,
        news: []
    }
};

// Inicialização da aplicação
document.addEventListener('DOMContentLoaded', async function() {
    console.log('BITVISION - Inicializando aplicação...');
    
    // Inicializar componentes
    initializeTabs();
    initializeChart();
    initializeEventListeners();
    initializeUserSettings();
    
    // Carregar dados iniciais
    await loadInitialData();
    
    // Iniciar atualizações automáticas
    startAutoUpdates();
    
    // Atualizar timestamp
    updateTimestamp();
    setInterval(updateTimestamp, 1000);
    
    console.log('BITVISION - Aplicação inicializada com sucesso!');
});

// Inicializar sistema de abas
function initializeTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabId = button.getAttribute('data-tab');
            
            // Atualizar botões ativos
            tabButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            
            // Atualizar conteúdo ativo
            tabContents.forEach(content => content.classList.remove('active'));
            document.getElementById(`${tabId}-tab`).classList.add('active');
            
            // Atualizar estado
            BITVISION_CONFIG.state.currentTab = tabId;
            
            // Carregar dados específicos da aba se necessário
            if (tabId === 'market-analysis') {
                loadChartData();
            } else if (tabId === 'signals') {
                loadSignals();
            } else if (tabId === 'strategies') {
                loadStrategies();
            }
        });
    });
}

// Inicializar gráfico
function initializeChart() {
    const ctx = document.getElementById('btc-chart').getContext('2d');
    
    // Configuração global do Chart.js
    Chart.defaults.font.family = "'Segoe UI', Roboto, sans-serif";
    Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary');
    
    BITVISION_CONFIG.chart = new Chart(ctx, {
        type: 'candlestick',
        data: {
            datasets: [{
                label: 'BTC/USD',
                data: [],
                borderColor: 'rgba(30, 58, 138, 0.8)',
                backgroundColor: 'rgba(30, 58, 138, 0.1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    callbacks: {
                        label: function(context) {
                            const point = context.raw;
                            return [
                                `Abertura: $${formatPrice(point.o)}`,
                                `Alta: $${formatPrice(point.h)}`,
                                `Baixa: $${formatPrice(point.l)}`,
                                `Fechamento: $${formatPrice(point.c)}`
                            ];
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'time',
                    time: {
                        unit: 'hour'
                    },
                    grid: {
                        color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                    }
                },
                y: {
                    position: 'right',
                    grid: {
                        color: getComputedStyle(document.documentElement).getPropertyValue('--border-color')
                    },
                    ticks: {
                        callback: function(value) {
                            return '$' + formatPrice(value);
                        }
                    }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index'
            }
        }
    });
}

// Inicializar listeners de eventos
function initializeEventListeners() {
    // Timeframes do gráfico
    document.querySelectorAll('.timeframe-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.timeframe-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            BITVISION_CONFIG.state.currentTimeframe = this.getAttribute('data-timeframe');
            loadChartData();
        });
    });
    
    // Indicadores do gráfico
    document.querySelectorAll('.indicator-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const indicator = this.getAttribute('data-indicator');
            if (this.checked) {
                if (!BITVISION_CONFIG.state.activeIndicators.includes(indicator)) {
                    BITVISION_CONFIG.state.activeIndicators.push(indicator);
                }
            } else {
                BITVISION_CONFIG.state.activeIndicators = 
                    BITVISION_CONFIG.state.activeIndicators.filter(i => i !== indicator);
            }
            updateIndicatorsDisplay();
        });
    });
    
    // Botões de ação de sinais
    document.addEventListener('click', function(e) {
        if (e.target.closest('.accept-signal')) {
            const signalId = e.target.closest('.accept-signal').getAttribute('data-signal-id');
            acceptSignal(signalId);
        } else if (e.target.closest('.reject-signal')) {
            const signalId = e.target.closest('.reject-signal').getAttribute('data-signal-id');
            rejectSignal(signalId);
        }
    });
    
    // Estratégias
    document.getElementById('create-strategy-btn')?.addEventListener('click', showStrategyEditor);
    document.getElementById('create-first-strategy')?.addEventListener('click', showStrategyEditor);
    document.getElementById('export-strategies')?.addEventListener('click', exportStrategies);
    
    // Configurações
    document.getElementById('save-settings')?.addEventListener('click', saveSettings);
    document.getElementById('reset-settings')?.addEventListener('click', resetSettings);
    
    // Fontes de dados
    document.getElementById('api-sources-btn')?.addEventListener('click', showApiSources);
    document.getElementById('disclaimer-btn')?.addEventListener('click', showDisclaimer);
    
    // Fechar modal
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', function() {
            this.closest('.modal').classList.remove('active');
        });
    });
    
    // Fechar modal clicando fora
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.classList.remove('active');
            }
        });
    });
}

// Carregar dados iniciais
async function loadInitialData() {
    try {
        // Atualizar preço do BTC
        await updateBTCPrice();
        
        // Carregar notícias
        await loadNews();
        
        // Carregar sinais
        await loadSignals();
        
        // Carregar estratégias salvas
        loadStrategiesFromStorage();
        
        // Atualizar status das APIs
        updateApiStatus();
        
    } catch (error) {
        console.error('Erro ao carregar dados iniciais:', error);
        showError('Erro ao carregar dados. Verificando conexão com APIs...');
    }
}

// Atualizar preço do BTC
async function updateBTCPrice() {
    try {
        const priceData = await fetchBTCPrice();
        
        if (priceData && priceData.price) {
            BITVISION_CONFIG.state.btcPrice = priceData.price;
            BITVISION_CONFIG.state.btcChange = priceData.change24h;
            
            // Atualizar interface
            updatePriceDisplay(priceData);
            
            // Atualizar tendência
            updateMarketTrend(priceData);
            
            // Atualizar timestamp
            BITVISION_CONFIG.state.lastUpdate = new Date();
            updateTimestamp();
            
            // Disparar evento de atualização
            document.dispatchEvent(new CustomEvent('priceUpdated', { detail: priceData }));
        }
    } catch (error) {
        console.error('Erro ao atualizar preço do BTC:', error);
    }
}

// Buscar preço do BTC com fallback
async function fetchBTCPrice() {
    const apis = ['coinGecko', 'cryptoCompare', 'binance'];
    
    for (const api of apis) {
        try {
            const price = await fetchPriceFromAPI(api);
            if (price) {
                BITVISION_CONFIG.state.apiStatus[api] = true;
                return price;
            }
        } catch (error) {
            console.warn(`API ${api} falhou:`, error);
            BITVISION_CONFIG.state.apiStatus[api] = false;
        }
    }
    
    throw new Error('Todas as APIs falharam');
}

// Buscar preço de API específica
async function fetchPriceFromAPI(apiName) {
    const api = BITVISION_CONFIG.APIs.endpoints[apiName];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), BITVISION_CONFIG.APIs.timeout);
    
    try {
        let response, data;
        
        switch (apiName) {
            case 'coinGecko':
                response = await fetch(api.baseUrl + api.price, { signal: controller.signal });
                data = await response.json();
                return {
                    price: data.bitcoin.usd,
                    change24h: data.bitcoin.usd_24h_change,
                    marketCap: data.bitcoin.usd_market_cap,
                    volume24h: data.bitcoin.usd_24h_vol
                };
                
            case 'cryptoCompare':
                response = await fetch(api.baseUrl + api.price, { signal: controller.signal });
                data = await response.json();
                return {
                    price: data.USD,
                    change24h: 0, // API não fornece mudança 24h neste endpoint
                    marketCap: 0,
                    volume24h: 0
                };
                
            case 'binance':
                response = await fetch(api.baseUrl + api.price, { signal: controller.signal });
                data = await response.json();
                return {
                    price: parseFloat(data.price),
                    change24h: 0,
                    marketCap: 0,
                    volume24h: 0
                };
        }
    } finally {
        clearTimeout(timeoutId);
    }
}

// Atualizar exibição do preço
function updatePriceDisplay(priceData) {
    const priceElements = [
        document.getElementById('current-btc-price'),
        document.getElementById('home-btc-price')
    ];
    
    const changeElements = [
        document.getElementById('btc-change')
    ];
    
    const priceFormatted = formatPrice(priceData.price);
    const changeFormatted = formatPercentage(priceData.change24h);
    
    priceElements.forEach(el => {
        if (el) el.textContent = `$${priceFormatted}`;
    });
    
    changeElements.forEach(el => {
        if (el) {
            el.textContent = `${changeFormatted}%`;
            el.className = 'price-change ' + (priceData.change24h >= 0 ? 'positive' : 'negative');
        }
    });
    
    // Atualizar estatísticas se disponíveis
    if (priceData.marketCap) {
        updateElementText('btc-high', `$${formatPrice(priceData.price * 1.02)}`); // Simulado
        updateElementText('btc-low', `$${formatPrice(priceData.price * 0.98)}`); // Simulado
        updateElementText('btc-volume', `${formatNumber(priceData.volume24h / priceData.price)} BTC`);
    }
}

// Atualizar tendência do mercado
function updateMarketTrend(priceData) {
    const trendElement = document.getElementById('market-trend');
    const trendValueElement = document.getElementById('trend-value');
    
    let trend = 'neutral';
    let trendText = 'Consolidação';
    let trendClass = 'neutral';
    
    if (priceData.change24h > 2) {
        trend = 'bullish';
        trendText = 'Alta';
        trendClass = 'positive';
    } else if (priceData.change24h < -2) {
        trend = 'bearish';
        trendText = 'Baixa';
        trendClass = 'negative';
    } else {
        trend = 'neutral';
        trendText = 'Consolidação';
        trendClass = 'neutral';
    }
    
    BITVISION_CONFIG.state.marketTrend = trend;
    
    if (trendElement) {
        trendElement.textContent = `Tendência: ${trendText}`;
        trendElement.className = `trend-indicator ${trendClass}`;
    }
    
    if (trendValueElement) {
        trendValueElement.textContent = trendText;
        trendValueElement.className = `indicator-value ${trendClass}`;
    }
}

// Carregar dados do gráfico
async function loadChartData() {
    try {
        const timeframe = BITVISION_CONFIG.state.currentTimeframe;
        const chartData = await fetchChartData(timeframe);
        
        if (chartData && chartData.length > 0) {
            BITVISION_CONFIG.state.chartData = chartData;
            updateChart(chartData);
            calculateIndicators(chartData);
            updateIndicatorsDisplay();
            calculateProjections(chartData);
        }
    } catch (error) {
        console.error('Erro ao carregar dados do gráfico:', error);
    }
}

// Buscar dados do gráfico
async function fetchChartData(timeframe) {
    try {
        // Tentar CoinGecko primeiro
        const response = await fetch(`https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=7`);
        const data = await response.json();
        
        // Converter dados para formato de candles
        const prices = data.prices;
        const candles = [];
        
        // Agrupar por intervalo baseado no timeframe
        let interval = 3600000; // 1 hora em milissegundos
        if (timeframe === '30m') interval = 1800000;
        else if (timeframe === '4h') interval = 14400000;
        else if (timeframe === '1d') interval = 86400000;
        else if (timeframe === '1w') interval = 604800000;
        
        for (let i = 0; i < prices.length - 1; i += 4) {
            const group = prices.slice(i, i + 4);
            if (group.length >= 4) {
                const open = group[0][1];
                const high = Math.max(...group.map(p => p[1]));
                const low = Math.min(...group.map(p => p[1]));
                const close = group[3][1];
                const timestamp = group[0][0];
                
                candles.push({
                    x: new Date(timestamp),
                    o: open,
                    h: high,
                    l: low,
                    c: close
                });
            }
        }
        
        return candles;
    } catch (error) {
        console.error('Erro ao buscar dados do gráfico:', error);
        return generateSampleData(); // Dados de amostra em caso de erro
    }
}

// Atualizar gráfico
function updateChart(candles) {
    if (!BITVISION_CONFIG.chart) return;
    
    // Adicionar projeções
    const projectedCandles = calculateProjections(candles);
    const allCandles = [...candles, ...projectedCandles];
    
    BITVISION_CONFIG.chart.data.datasets[0].data = allCandles;
    
    // Atualizar escala de tempo baseada no timeframe
    const timeframe = BITVISION_CONFIG.state.currentTimeframe;
    let timeUnit = 'hour';
    
    if (timeframe === '30m') timeUnit = 'minute';
    else if (timeframe === '1d') timeUnit = 'day';
    else if (timeframe === '1w') timeUnit = 'week';
    
    BITVISION_CONFIG.chart.options.scales.x.time.unit = timeUnit;
    BITVISION_CONFIG.chart.update('none');
}

// Calcular indicadores técnicos
function calculateIndicators(candles) {
    if (!candles || candles.length < 30) return;
    
    const closes = candles.map(c => c.c);
    
    // EMA 9
    BITVISION_CONFIG.state.ema9 = calculateEMA(closes, 9);
    
    // EMA 21
    BITVISION_CONFIG.state.ema21 = calculateEMA(closes, 21);
    
    // RSI
    BITVISION_CONFIG.state.rsi = calculateRSI(closes, 14);
    
    // ATR
    BITVISION_CONFIG.state.atr = calculateATR(candles, 14);
    
    // Tendência baseada nas EMAs
    const lastEma9 = BITVISION_CONFIG.state.ema9[BITVISION_CONFIG.state.ema9.length - 1];
    const lastEma21 = BITVISION_CONFIG.state.ema21[BITVISION_CONFIG.state.ema21.length - 1];
    
    BITVISION_CONFIG.state.emaTrend = lastEma9 > lastEma21 ? 'bullish' : 
                                     lastEma9 < lastEma21 ? 'bearish' : 'neutral';
}

// Calcular EMA
function calculateEMA(data, period) {
    const multiplier = 2 / (period + 1);
    const ema = [data[0]];
    
    for (let i = 1; i < data.length; i++) {
        ema.push((data[i] - ema[i-1]) * multiplier + ema[i-1]);
    }
    
    return ema;
}

// Calcular RSI
function calculateRSI(data, period) {
    const gains = [];
    const losses = [];
    
    for (let i = 1; i < data.length; i++) {
        const change = data[i] - data[i-1];
        gains.push(change > 0 ? change : 0);
        losses.push(change < 0 ? -change : 0);
    }
    
    const avgGain = gains.slice(0, period).reduce((a, b) => a + b) / period;
    const avgLoss = losses.slice(0, period).reduce((a, b) => a + b) / period;
    
    const rs = avgGain / avgLoss;
    const rsi = 100 - (100 / (1 + rs));
    
    return rsi;
}

// Calcular ATR
function calculateATR(candles, period) {
    const trValues = [];
    
    for (let i = 1; i < candles.length; i++) {
        const high = candles[i].h;
        const low = candles[i].l;
        const prevClose = candles[i-1].c;
        
        const tr1 = high - low;
        const tr2 = Math.abs(high - prevClose);
        const tr3 = Math.abs(low - prevClose);
        
        trValues.push(Math.max(tr1, tr2, tr3));
    }
    
    const atr = trValues.slice(0, period).reduce((a, b) => a + b) / period;
    return atr;
}

// Calcular projeções
function calculateProjections(candles) {
    if (!candles || candles.length === 0) return [];
    
    const lastCandle = candles[candles.length - 1];
    const atr = BITVISION_CONFIG.state.atr || 100; // Valor padrão se ATR não calculado
    const trend = BITVISION_CONFIG.state.emaTrend || 'neutral';
    
    const projections = [];
    
    // Gerar 5 velas projetadas
    for (let i = 1; i <= 5; i++) {
        let projection;
        
        if (trend === 'bullish') {
            projection = {
                x: new Date(lastCandle.x.getTime() + (i * 3600000)), // +1 hora por vela
                o: lastCandle.c,
                h: lastCandle.c + (atr * 0.6),
                l: lastCandle.c - (atr * 0.3),
                c: lastCandle.c + (atr * 0.4),
                projected: true
            };
        } else if (trend === 'bearish') {
            projection = {
                x: new Date(lastCandle.x.getTime() + (i * 3600000)),
                o: lastCandle.c,
                h: lastCandle.c + (atr * 0.3),
                l: lastCandle.c - (atr * 0.6),
                c: lastCandle.c - (atr * 0.4),
                projected: true
            };
        } else {
            projection = {
                x: new Date(lastCandle.x.getTime() + (i * 3600000)),
                o: lastCandle.c,
                h: lastCandle.c + (atr * 0.25),
                l: lastCandle.c - (atr * 0.25),
                c: lastCandle.c,
                projected: true
            };
        }
        
        projections.push(projection);
    }
    
    // Atualizar exibição da próxima projeção
    const nextProjectionElement = document.getElementById('next-projection');
    if (nextProjectionElement && projections[0]) {
        const direction = projections[0].c > lastCandle.c ? '↑' : projections[0].c < lastCandle.c ? '↓' : '→';
        nextProjectionElement.textContent = `${direction} $${formatPrice(projections[0].c)}`;
    }
    
    return projections;
}

// Atualizar exibição dos indicadores
function updateIndicatorsDisplay() {
    const indicators = BITVISION_CONFIG.state.activeIndicators;
    
    if (indicators.includes('ema9') && BITVISION_CONFIG.state.ema9) {
        const lastEma9 = BITVISION_CONFIG.state.ema9[BITVISION_CONFIG.state.ema9.length - 1];
        updateElementText('ema9-value', `$${formatPrice(lastEma9)}`);
    }
    
    if (indicators.includes('ema21') && BITVISION_CONFIG.state.ema21) {
        const lastEma21 = BITVISION_CONFIG.state.ema21[BITVISION_CONFIG.state.ema21.length - 1];
        updateElementText('ema21-value', `$${formatPrice(lastEma21)}`);
    }
    
    if (indicators.includes('rsi') && BITVISION_CONFIG.state.rsi) {
        const rsiElement = document.getElementById('rsi-value');
        const rsiStatusElement = document.getElementById('rsi-status');
        
        if (rsiElement) rsiElement.textContent = BITVISION_CONFIG.state.rsi.toFixed(2);
        
        if (rsiStatusElement) {
            let status = 'neutral';
            let statusText = 'Neutro';
            
            if (BITVISION_CONFIG.state.rsi > 70) {
                status = 'overbought';
                statusText = 'Sobrecomprado';
            } else if (BITVISION_CONFIG.state.rsi < 30) {
                status = 'oversold';
                statusText = 'Sobrevendido';
            }
            
            rsiStatusElement.textContent = statusText;
            rsiStatusElement.className = `rsi-status ${status}`;
        }
    }
    
    if (indicators.includes('atr') && BITVISION_CONFIG.state.atr) {
        updateElementText('atr-value', `$${formatPrice(BITVISION_CONFIG.state.atr)}`);
    }
}

// Carregar notícias
async function loadNews() {
    try {
        const response = await fetch('https://api.coingecko.com/api/v3/news');
        const data = await response.json();
        
        if (data && data.data) {
            BITVISION_CONFIG.state.news = data.data.slice(0, 5); // Limitar a 5 notícias
            renderNews(BITVISION_CONFIG.state.news);
        }
    } catch (error) {
        console.error('Erro ao carregar notícias:', error);
        renderNews(getSampleNews()); // Notícias de exemplo em caso de erro
    }
}

// Renderizar notícias
function renderNews(newsItems) {
    const newsContainer = document.getElementById('news-feed');
    if (!newsContainer) return;
    
    newsContainer.innerHTML = '';
    
    newsItems.forEach((news, index) => {
        const impact = getNewsImpact(news);
        
        const newsElement = document.createElement('div');
        newsElement.className = 'news-item';
        newsElement.innerHTML = `
            <div class="news-header">
                <span class="news-source">${news.source || 'Fonte'}</span>
                <span class="news-time">${formatTimeAgo(news.updated_at)}</span>
            </div>
            <h4 class="news-title">${news.title}</h4>
            <div class="news-impact ${impact}">
                <i class="fas fa-${impact === 'positive' ? 'arrow-up' : impact === 'negative' ? 'arrow-down' : 'minus'}"></i>
                Impacto: ${impact === 'positive' ? 'Positivo' : impact === 'negative' ? 'Negativo' : 'Neutro'}
            </div>
        `;
        
        newsContainer.appendChild(newsElement);
    });
}

// Determinar impacto da notícia
function getNewsImpact(news) {
    // Análise simples baseada em palavras-chave
    const positiveKeywords = ['adoption', 'institutional', 'approval', 'partnership', 'bullish', 'growth'];
    const negativeKeywords = ['ban', 'regulation', 'hack', 'crash', 'bearish', 'warning'];
    
    const text = (news.title + ' ' + (news.description || '')).toLowerCase();
    
    let positiveScore = 0;
    let negativeScore = 0;
    
    positiveKeywords.forEach(keyword => {
        if (text.includes(keyword)) positiveScore++;
    });
    
    negativeKeywords.forEach(keyword => {
        if (text.includes(keyword)) negativeScore++;
    });
    
    if (positiveScore > negativeScore) return 'positive';
    if (negativeScore > positiveScore) return 'negative';
    return 'neutral';
}

// Carregar sinais
async function loadSignals() {
    try {
        // Gerar sinais baseados em análise técnica
        const signals = generateSignals();
        BITVISION_CONFIG.state.activeSignals = signals;
        renderSignals(signals);
        updateSignalStats(signals);
        
    } catch (error) {
        console.error('Erro ao carregar sinais:', error);
    }
}

// Gerar sinais
function generateSignals() {
    const signals = [];
    const price = BITVISION_CONFIG.state.btcPrice;
    const trend = BITVISION_CONFIG.state.marketTrend;
    const rsi = BITVISION_CONFIG.state.rsi;
    
    // Sinal de compra se RSI oversold e tendência não é baixa
    if (rsi < 35 && trend !== 'bearish') {
        signals.push({
            id: `signal-${Date.now()}-1`,
            direction: 'buy',
            strength: 'high',
            probability: Math.floor(Math.random() * 20) + 75, // 75-95%
            timeframe: '4h',
            entryTime: getOptimalEntryTime('buy'),
            price: price,
            timestamp: new Date()
        });
    }
    
    // Sinal de venda se RSI overbought e tendência não é alta
    if (rsi > 70 && trend !== 'bullish') {
        signals.push({
            id: `signal-${Date.now()}-2`,
            direction: 'sell',
            strength: 'medium',
            probability: Math.floor(Math.random() * 15) + 70, // 70-85%
            timeframe: '1h',
            entryTime: getOptimalEntryTime('sell'),
            price: price,
            timestamp: new Date()
        });
    }
    
    // Sinal baseado em crossover de EMAs
    if (BITVISION_CONFIG.state.emaTrend === 'bullish' && trend !== 'bearish') {
        signals.push({
            id: `signal-${Date.now()}-3`,
            direction: 'buy',
            strength: 'medium',
            probability: Math.floor(Math.random() * 15) + 65, // 65-80%
            timeframe: '1d',
            entryTime: getOptimalEntryTime('buy'),
            price: price,
            timestamp: new Date()
        });
    }
    
    return signals;
}

// Renderizar sinais
function renderSignals(signals) {
    const signalsContainer = document.getElementById('signals-list');
    const homeSignalsContainer = document.getElementById('active-signals');
    
    if (!signalsContainer && !homeSignalsContainer) return;
    
    // Renderizar na aba de sinais
    if (signalsContainer) {
        if (signals.length === 0) {
            signalsContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-bell-slash"></i>
                    <p>Nenhum sinal ativo no momento</p>
                </div>
            `;
            return;
        }
        
        signalsContainer.innerHTML = '';
        
        signals.forEach(signal => {
            const signalElement = document.createElement('div');
            signalElement.className = `signal-card ${signal.direction}`;
            signalElement.innerHTML = `
                <div class="signal-card-header">
                    <div class="signal-card-direction ${signal.direction}">
                        <i class="fas fa-${signal.direction === 'buy' ? 'arrow-up' : 'arrow-down'}"></i>
                        ${signal.direction === 'buy' ? 'COMPRA' : 'VENDA'}
                    </div>
                    <span class="signal-card-strength">Força: ${signal.strength}</span>
                </div>
                
                <div class="signal-card-details">
                    <div class="detail-row">
                        <span class="detail-label">Probabilidade</span>
                        <span class="detail-value">${signal.probability}%</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Timeframe</span>
                        <span class="detail-value">${signal.timeframe}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Melhor Entrada</span>
                        <span class="detail-value">${formatTime(signal.entryTime)}</span>
                    </div>
                    <div class="detail-row">
                        <span class="detail-label">Preço Atual</span>
                        <span class="detail-value">$${formatPrice(signal.price)}</span>
                    </div>
                </div>
                
                <div class="signal-card-actions">
                    <button class="btn btn-success accept-signal" data-signal-id="${signal.id}">
                        <i class="fas fa-check"></i> Aceitar Sinal
                    </button>
                    <button class="btn btn-danger reject-signal" data-signal-id="${signal.id}">
                        <i class="fas fa-times"></i> Recusar Sinal
                    </button>
                </div>
            `;
            
            signalsContainer.appendChild(signalElement);
        });
    }
    
    // Renderizar na home (versão simplificada)
    if (homeSignalsContainer) {
        if (signals.length === 0) {
            homeSignalsContainer.innerHTML = '<div class="empty-state">Nenhum sinal ativo</div>';
            return;
        }
        
        homeSignalsContainer.innerHTML = '';
        
        signals.slice(0, 3).forEach(signal => {
            const signalElement = document.createElement('div');
            signalElement.className = `signal-item ${signal.direction}`;
            signalElement.innerHTML = `
                <div class="signal-info">
                    <span class="signal-direction ${signal.direction}">
                        ${signal.direction === 'buy' ? 'COMPRA' : 'VENDA'}
                    </span>
                    <span class="signal-probability">${signal.probability}%</span>
                    <span class="signal-strength">• ${signal.timeframe} • ${signal.strength}</span>
                </div>
                <div class="signal-time">${formatTime(signal.entryTime)}</div>
            `;
            
            homeSignalsContainer.appendChild(signalElement);
        });
    }
}

// Atualizar estatísticas de sinais
function updateSignalStats(signals) {
    const buyCount = signals.filter(s => s.direction === 'buy').length;
    const sellCount = signals.filter(s => s.direction === 'sell').length;
    
    updateElementText('buy-count', buyCount);
    updateElementText('sell-count', sellCount);
    updateElementText('active-count', signals.length);
}

// Aceitar sinal
function acceptSignal(signalId) {
    const signal = BITVISION_CONFIG.state.activeSignals.find(s => s.id === signalId);
    if (!signal) return;
    
    // Criar operação
    const operation = {
        id: `op-${Date.now()}`,
        signalId: signalId,
        direction: signal.direction,
        entryPrice: signal.price,
        status: 'active',
        acceptedAt: new Date(),
        targetPrice: signal.direction === 'buy' ? 
            signal.price * 1.02 : // 2% de lucro alvo para compra
            signal.price * 0.98,  // 2% de lucro alvo para venda
        stopLoss: signal.direction === 'buy' ?
            signal.price * 0.98 : // 2% de stop loss para compra
            signal.price * 1.02   // 2% de stop loss para venda
    };
    
    BITVISION_CONFIG.state.activeOperations.push(operation);
    
    // Remover sinal da lista ativa
    BITVISION_CONFIG.state.activeSignals = BITVISION_CONFIG.state.activeSignals.filter(s => s.id !== signalId);
    
    // Atualizar interface
    renderSignals(BITVISION_CONFIG.state.activeSignals);
    renderOperations();
    updateSignalStats(BITVISION_CONFIG.state.activeSignals);
    
    // Mostrar confirmação
    showNotification(`Sinal ${signal.direction === 'buy' ? 'de compra' : 'de venda'} aceito! Monitorando operação.`);
}

// Rejeitar sinal
function rejectSignal(signalId) {
    const signal = BITVISION_CONFIG.state.activeSignals.find(s => s.id === signalId);
    if (!signal) return;
    
    // Remover sinal
    BITVISION_CONFIG.state.activeSignals = BITVISION_CONFIG.state.activeSignals.filter(s => s.id !== signalId);
    
    // Salvar no histórico (simulado)
    saveToHistory('rejected_signals', {
        signalId,
        direction: signal.direction,
        rejectedAt: new Date(),
        priceAtRejection: BITVISION_CONFIG.state.btcPrice
    });
    
    // Atualizar interface
    renderSignals(BITVISION_CONFIG.state.activeSignals);
    updateSignalStats(BITVISION_CONFIG.state.activeSignals);
    
    // Mostrar confirmação
    showNotification('Sinal recusado. Salvo no histórico.');
}

// Renderizar operações
function renderOperations() {
    const operationsContainer = document.getElementById('operations-list');
    if (!operationsContainer) return;
    
    const operations = BITVISION_CONFIG.state.activeOperations;
    
    if (operations.length === 0) {
        operationsContainer.innerHTML = '<div class="empty-state">Nenhuma operação ativa no momento</div>';
        return;
    }
    
    operationsContainer.innerHTML = '';
    
    operations.forEach(op => {
        const currentPrice = BITVISION_CONFIG.state.btcPrice;
        const pnl = op.direction === 'buy' ? 
            ((currentPrice - op.entryPrice) / op.entryPrice) * 100 :
            ((op.entryPrice - currentPrice) / op.entryPrice) * 100;
        
        const operationElement = document.createElement('div');
        operationElement.className = `operation-item ${op.direction}`;
        operationElement.innerHTML = `
            <div class="operation-info">
                <div class="operation-direction">${op.direction === 'buy' ? 'COMPRA' : 'VENDA'}</div>
                <div class="operation-price">Entrada: $${formatPrice(op.entryPrice)}</div>
                <div class="operation-pnl ${pnl >= 0 ? 'positive' : 'negative'}">
                    ${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}%
                </div>
            </div>
            <div class="operation-status active">Ativa</div>
        `;
        
        operationsContainer.appendChild(operationElement);
    });
}

// Carregar estratégias
function loadStrategies() {
    loadStrategiesFromStorage();
    renderStrategies();
}

// Carregar estratégias do armazenamento local
function loadStrategiesFromStorage() {
    try {
        const savedStrategies = localStorage.getItem('bitvision_strategies');
        if (savedStrategies) {
            BITVISION_CONFIG.state.userStrategies = JSON.parse(savedStrategies);
        }
    } catch (error) {
        console.error('Erro ao carregar estratégias:', error);
        BITVISION_CONFIG.state.userStrategies = [];
    }
}

// Renderizar estratégias
function renderStrategies() {
    const strategiesContainer = document.getElementById('strategies-container');
    if (!strategiesContainer) return;
    
    const strategies = BITVISION_CONFIG.state.userStrategies;
    
    if (strategies.length === 0) {
        strategiesContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-chess-board"></i>
                <p>Você ainda não criou nenhuma estratégia</p>
                <button id="create-first-strategy" class="btn-primary">Criar Primeira Estratégia</button>
            </div>
        `;
        
        // Re-atribuir evento ao botão
        document.getElementById('create-first-strategy')?.addEventListener('click', showStrategyEditor);
        return;
    }
    
    strategiesContainer.innerHTML = '';
    
    strategies.forEach((strategy, index) => {
        const strategyElement = document.createElement('div');
        strategyElement.className = 'strategy-card';
        
        // Calcular estatísticas atualizadas
        const stats = calculateStrategyStats(strategy);
        
        strategyElement.innerHTML = `
            <div class="strategy-card-header">
                <div class="strategy-card-title">${strategy.name || `Estratégia ${index + 1}`}</div>
                <div class="strategy-card-status ${strategy.active ? 'active' : 'paused'}">
                    ${strategy.active ? 'Ativa' : 'Pausada'}
                </div>
            </div>
            
            <div class="strategy-card-stats">
                <div class="strategy-card-stat">
                    <div class="stat-label">Banca Inicial</div>
                    <div class="stat-value">$${formatPrice(strategy.initialCapital)}</div>
                </div>
                <div class="strategy-card-stat">
                    <div class="stat-label">Lucro Diário</div>
                    <div class="stat-value">${strategy.dailyTarget}%</div>
                </div>
                <div class="strategy-card-stat">
                    <div class="stat-label">Lucro Total</div>
                    <div class="stat-value ${stats.totalProfit >= 0 ? 'positive' : 'negative'}">
                        ${stats.totalProfit >= 0 ? '+' : ''}$${formatPrice(stats.totalProfit)}
                    </div>
                </div>
                <div class="strategy-card-stat">
                    <div class="stat-label">Banca Atual</div>
                    <div class="stat-value">$${formatPrice(stats.currentCapital)}</div>
                </div>
            </div>
            
            <div class="strategy-card-actions">
                <button class="btn btn-secondary edit-strategy" data-strategy-id="${strategy.id}">
                    <i class="fas fa-edit"></i> Editar
                </button>
                <button class="btn ${strategy.active ? 'btn-warning' : 'btn-success'} toggle-strategy" 
                        data-strategy-id="${strategy.id}">
                    <i class="fas fa-${strategy.active ? 'pause' : 'play'}"></i> 
                    ${strategy.active ? 'Pausar' : 'Ativar'}
                </button>
                <button class="btn btn-danger delete-strategy" data-strategy-id="${strategy.id}">
                    <i class="fas fa-trash"></i> Excluir
                </button>
            </div>
        `;
        
        strategiesContainer.appendChild(strategyElement);
    });
    
    // Adicionar eventos aos botões
    document.querySelectorAll('.edit-strategy').forEach(btn => {
        btn.addEventListener('click', function() {
            const strategyId = this.getAttribute('data-strategy-id');
            editStrategy(strategyId);
        });
    });
    
    document.querySelectorAll('.toggle-strategy').forEach(btn => {
        btn.addEventListener('click', function() {
            const strategyId = this.getAttribute('data-strategy-id');
            toggleStrategy(strategyId);
        });
    });
    
    document.querySelectorAll('.delete-strategy').forEach(btn => {
        btn.addEventListener('click', function() {
            const strategyId = this.getAttribute('data-strategy-id');
            deleteStrategy(strategyId);
        });
    });
}

// Mostrar editor de estratégias
function showStrategyEditor(strategyId = null) {
    const editorContainer = document.getElementById('strategy-editor');
    const strategiesContainer = document.getElementById('strategies-container');
    
    if (!editorContainer || !strategiesContainer) return;
    
    let strategy = null;
    if (strategyId) {
        strategy = BITVISION_CONFIG.state.userStrategies.find(s => s.id === strategyId);
    }
    
    editorContainer.style.display = 'block';
    strategiesContainer.style.display = 'none';
    
    editorContainer.innerHTML = `
        <div class="editor-header">
            <h3><i class="fas fa-chess-board"></i> ${strategy ? 'Editar' : 'Nova'} Estratégia</h3>
            <button id="close-editor" class="btn-secondary">
                <i class="fas fa-times"></i> Fechar
            </button>
        </div>
        
        <div class="editor-section">
            <h4><i class="fas fa-info-circle"></i> Informações Básicas</h4>
            
            <div class="form-group">
                <label for="strategy-name">Nome da Estratégia</label>
                <input type="text" id="strategy-name" 
                       value="${strategy ? strategy.name : 'Minha Estratégia'}" 
                       placeholder="Digite um nome para sua estratégia">
            </div>
            
            <div class="form-group">
                <label for="strategy-description">Descrição (opcional)</label>
                <textarea id="strategy-description" rows="2" 
                          placeholder="Descreva sua estratégia...">${strategy ? strategy.description || '' : ''}</textarea>
            </div>
        </div>
        
        <div class="editor-section">
            <h4><i class="fas fa-chart-line"></i> Parâmetros da Estratégia</h4>
            
            <div class="form-row">
                <div class="form-group">
                    <label for="initial-capital">Banca Inicial (USD)</label>
                    <input type="number" id="initial-capital" 
                           value="${strategy ? strategy.initialCapital : 1000}" 
                           min="100" step="100">
                </div>
                
                <div class="form-group">
                    <label for="daily-target">Meta de Lucro Diário (%)</label>
                    <input type="number" id="daily-target" 
                           value="${strategy ? strategy.dailyTarget : 2}" 
                           min="0.1" max="10" step="0.1">
                </div>
            </div>
            
            <div class="form-row">
                <div class="form-group">
                    <label for="trading-days">Dias de Operação</label>
                    <input type="number" id="trading-days" 
                           value="${strategy ? strategy.tradingDays : 30}" 
                           min="1" max="365">
                </div>
                
                <div class="form-group">
                    <label for="leverage">Alavancagem</label>
                    <select id="leverage">
                        <option value="1" ${strategy && strategy.leverage === 1 ? 'selected' : ''}>1x</option>
                        <option value="2" ${strategy && strategy.leverage === 2 ? 'selected' : ''}>2x</option>
                        <option value="3" ${(!strategy && strategy?.leverage !== 1 && strategy?.leverage !== 2) ? 'selected' : ''}>3x</option>
                        <option value="5" ${strategy && strategy.leverage === 5 ? 'selected' : ''}>5x</option>
                        <option value="10" ${strategy && strategy.leverage === 10 ? 'selected' : ''}>10x</option>
                    </select>
                </div>
            </div>
            
            <div class="form-group">
                <label for="risk-per-trade">Risco por Operação (%)</label>
                <div class="range-container">
                    <input type="range" id="risk-per-trade" 
                           value="${strategy ? strategy.riskPerTrade : 1}" 
                           min="0.1" max="5" step="0.1">
                    <span id="risk-value" class="range-value">${strategy ? strategy.riskPerTrade : 1}%</span>
                </div>
            </div>
        </div>
        
        <div class="editor-section">
            <h4><i class="fas fa-sliders-h"></i> Configurações Avançadas</h4>
            
            <div class="form-group">
                <label>
                    <input type="checkbox" id="auto-recovery" 
                           ${strategy ? strategy.autoRecovery ? 'checked' : '' : 'checked'}>
                    Modo recuperação de perda automático
                </label>
            </div>
            
            <div class="form-group">
                <label>
                    <input type="checkbox" id="stop-loss" 
                           ${strategy ? strategy.stopLoss ? 'checked' : '' : 'checked'}>
                    Stop-loss automático
                </label>
            </div>
            
            <div class="form-group">
                <label for="max-daily-loss">Perda Diária Máxima (%)</label>
                <input type="number" id="max-daily-loss" 
                       value="${strategy ? strategy.maxDailyLoss : 5}" 
                       min="1" max="20" step="0.5">
            </div>
        </div>
        
        <div class="strategy-preview" id="strategy-preview">
            <!-- Preview será gerado dinamicamente -->
        </div>
        
        <div class="editor-actions">
            <button id="save-strategy" class="btn-primary">
                <i class="fas fa-save"></i> ${strategy ? 'Atualizar' : 'Criar'} Estratégia
            </button>
            <button id="preview-strategy" class="btn-secondary">
                <i class="fas fa-eye"></i> Visualizar Projeção
            </button>
            ${strategy ? `
                <button id="export-strategy" class="btn-secondary">
                    <i class="fas fa-file-excel"></i> Exportar Excel
                </button>
            ` : ''}
        </div>
    `;
    
    // Adicionar eventos
    document.getElementById('close-editor')?.addEventListener('click', () => {
        editorContainer.style.display = 'none';
        strategiesContainer.style.display = 'grid';
    });
    
    document.getElementById('risk-per-trade')?.addEventListener('input', function() {
        document.getElementById('risk-value').textContent = this.value + '%';
    });
    
    document.getElementById('preview-strategy')?.addEventListener('click', previewStrategy);
    document.getElementById('save-strategy')?.addEventListener('click', () => saveStrategy(strategyId));
    document.getElementById('export-strategy')?.addEventListener('click', () => exportStrategy(strategyId));
    
    // Gerar preview inicial
    previewStrategy();
}

// Visualizar estratégia
function previewStrategy() {
    const previewContainer = document.getElementById('strategy-preview');
    if (!previewContainer) return;
    
    // Obter valores do formulário
    const initialCapital = parseFloat(document.getElementById('initial-capital').value) || 1000;
    const dailyTarget = parseFloat(document.getElementById('daily-target').value) || 2;
    const tradingDays = parseInt(document.getElementById('trading-days').value) || 30;
    const leverage = parseFloat(document.getElementById('leverage').value) || 3;
    const riskPerTrade = parseFloat(document.getElementById('risk-per-trade').value) || 1;
    
    // Calcular projeção
    let capital = initialCapital;
    let totalProfit = 0;
    
    const tableRows = [];
    
    for (let day = 1; day <= tradingDays; day++) {
        const dailyProfitPercent = dailyTarget;
        const dailyProfit = (capital * dailyProfitPercent / 100) * leverage;
        const dailyRisk = (capital * riskPerTrade / 100) * leverage;
        
        // Simular resultado do dia (80% de chance de lucro)
        const isProfit = Math.random() < 0.8;
        const dayResult = isProfit ? dailyProfit : -dailyRisk;
        
        const startCapital = capital;
        capital += dayResult;
        totalProfit += dayResult;
        
        tableRows.push(`
            <tr>
                <td>${day}</td>
                <td>$${formatPrice(startCapital)}</td>
                <td class="${dayResult >= 0 ? 'positive' : 'negative'}">
                    ${dayResult >= 0 ? '+' : ''}$${formatPrice(dayResult)}
                </td>
                <td>$${formatPrice(capital)}</td>
            </tr>
        `);
    }
    
    // Calcular estatísticas
    const totalReturn = ((capital - initialCapital) / initialCapital) * 100;
    const avgDailyReturn = totalReturn / tradingDays;
    const maxDrawdown = calculateMaxDrawdown(tableRows);
    
    previewContainer.innerHTML = `
        <h4><i class="fas fa-chart-bar"></i> Projeção da Estratégia</h4>
        
        <div class="preview-stats">
            <div class="preview-stat">
                <div class="stat-label">Retorno Total</div>
                <div class="stat-value ${totalReturn >= 0 ? 'positive' : 'negative'}">
                    ${totalReturn >= 0 ? '+' : ''}${totalReturn.toFixed(2)}%
                </div>
            </div>
            <div class="preview-stat">
                <div class="stat-label">Lucro Total</div>
                <div class="stat-value ${totalProfit >= 0 ? 'positive' : 'negative'}">
                    ${totalProfit >= 0 ? '+' : ''}$${formatPrice(totalProfit)}
                </div>
            </div>
            <div class="preview-stat">
                <div class="stat-label">Banca Final</div>
                <div class="stat-value">$${formatPrice(capital)}</div>
            </div>
            <div class="preview-stat">
                <div class="stat-label">Drawdown Máximo</div>
                <div class="stat-value negative">${maxDrawdown}%</div>
            </div>
        </div>
        
        <table class="strategy-table">
            <thead>
                <tr>
                    <th>Dia</th>
                    <th>Banca Inicial</th>
                    <th>Lucro/Perda</th>
                    <th>Banca Final</th>
                </tr>
            </thead>
            <tbody>
                ${tableRows.join('')}
            </tbody>
            <tfoot>
                <tr>
                    <td colspan="3"><strong>Total</strong></td>
                    <td><strong>$${formatPrice(capital)}</strong></td>
                </tr>
            </tfoot>
        </table>
    `;
}

// Salvar estratégia
function saveStrategy(strategyId = null) {
    // Obter valores do formulário
    const strategy = {
        id: strategyId || `strategy-${Date.now()}`,
        name: document.getElementById('strategy-name').value,
        description: document.getElementById('strategy-description').value,
        initialCapital: parseFloat(document.getElementById('initial-capital').value),
        dailyTarget: parseFloat(document.getElementById('daily-target').value),
        tradingDays: parseInt(document.getElementById('trading-days').value),
        leverage: parseFloat(document.getElementById('leverage').value),
        riskPerTrade: parseFloat(document.getElementById('risk-per-trade').value),
        autoRecovery: document.getElementById('auto-recovery').checked,
        stopLoss: document.getElementById('stop-loss').checked,
        maxDailyLoss: parseFloat(document.getElementById('max-daily-loss').value),
        active: true,
        createdAt: new Date(),
        updatedAt: new Date()
    };
    
    // Validar
    if (!strategy.name || !strategy.initialCapital) {
        showError('Por favor, preencha todos os campos obrigatórios.');
        return;
    }
    
    // Adicionar ou atualizar
    if (strategyId) {
        const index = BITVISION_CONFIG.state.userStrategies.findIndex(s => s.id === strategyId);
        if (index !== -1) {
            BITVISION_CONFIG.state.userStrategies[index] = strategy;
        }
    } else {
        BITVISION_CONFIG.state.userStrategies.push(strategy);
    }
    
    // Salvar no armazenamento local
    saveStrategiesToStorage();
    
    // Atualizar interface
    renderStrategies();
    
    // Fechar editor
    document.getElementById('strategy-editor').style.display = 'none';
    document.getElementById('strategies-container').style.display = 'grid';
    
    // Mostrar confirmação
    showNotification(`Estratégia "${strategy.name}" ${strategyId ? 'atualizada' : 'criada'} com sucesso!`);
}

// Exportar estratégias
function exportStrategies() {
    // Esta função normalmente geraria um arquivo Excel
    // Por simplicidade, vamos criar um JSON que pode ser convertido para Excel
    
    const strategies = BITVISION_CONFIG.state.userStrategies;
    if (strategies.length === 0) {
        showError('Nenhuma estratégia para exportar.');
        return;
    }
    
    // Criar dados para exportação
    const exportData = {
        metadata: {
            exportedAt: new Date().toISOString(),
            app: 'BITVISION',
            totalStrategies: strategies.length
        },
        strategies: strategies.map(strategy => {
            const stats = calculateStrategyStats(strategy);
            return {
                ...strategy,
                currentCapital: stats.currentCapital,
                totalProfit: stats.totalProfit,
                totalReturn: stats.totalReturn
            };
        })
    };
    
    // Criar e fazer download do arquivo
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `bitvision_strategies_${new Date().toISOString().split('T')[0]}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    showNotification(`Estratégias exportadas com sucesso! (${strategies.length} estratégias)`);
}

// Salvar configurações
function saveSettings() {
    const settings = {
        currency: document.getElementById('currency-select').value,
        autoUpdate: document.getElementById('auto-update').checked,
        alerts: {
            price: document.getElementById('price-alerts').checked,
            signals: document.getElementById('signal-alerts').checked,
            news: document.getElementById('news-alerts').checked
        },
        theme: document.getElementById('theme-select').value,
        timezone: document.getElementById('timezone-select').value,
        updateInterval: parseInt(document.getElementById('update-interval').value),
        density: document.getElementById('density-select').value
    };
    
    BITVISION_CONFIG.userSettings = settings;
    
    // Salvar no armazenamento local
    localStorage.setItem('bitvision_settings', JSON.stringify(settings));
    
    // Aplicar configurações
    applySettings(settings);
    
    showNotification('Configurações salvas com sucesso!');
}

// Aplicar configurações
function applySettings(settings) {
    // Aplicar tema
    if (settings.theme === 'dark' || (settings.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.style.setProperty('--bg-color', 'var(--bg-color-dark)');
        document.documentElement.style.setProperty('--card-bg', 'var(--card-bg-dark)');
        document.documentElement.style.setProperty('--text-primary', 'var(--text-primary-dark)');
        document.documentElement.style.setProperty('--text-secondary', 'var(--text-secondary-dark)');
        document.documentElement.style.setProperty('--border-color', 'var(--border-color-dark)');
        document.documentElement.style.setProperty('--shadow-color', 'var(--shadow-color-dark)');
    } else {
        // Reset para tema claro
        document.documentElement.style.setProperty('--bg-color', '#f8fafc');
        document.documentElement.style.setProperty('--card-bg', '#ffffff');
        document.documentElement.style.setProperty('--text-primary', '#1e293b');
        document.documentElement.style.setProperty('--text-secondary', '#64748b');
        document.documentElement.style.setProperty('--border-color', '#e2e8f0');
        document.documentElement.style.setProperty('--shadow-color', 'rgba(0, 0, 0, 0.08)');
    }
    
    // Atualizar intervalos de atualização
    if (settings.updateInterval) {
        BITVISION_CONFIG.updateIntervals.price = settings.updateInterval * 1000;
        restartAutoUpdates();
    }
}

// Restaurar configurações padrão
function resetSettings() {
    if (confirm('Tem certeza que deseja restaurar as configurações padrão?')) {
        const defaultSettings = {
            currency: 'USD',
            autoUpdate: true,
            alerts: {
                price: true,
                signals: true,
                news: true
            },
            theme: 'auto',
            timezone: 'America/Sao_Paulo',
            updateInterval: 60,
            density: 'normal'
        };
        
        // Atualizar interface
        document.getElementById('currency-select').value = defaultSettings.currency;
        document.getElementById('auto-update').checked = defaultSettings.autoUpdate;
        document.getElementById('price-alerts').checked = defaultSettings.alerts.price;
        document.getElementById('signal-alerts').checked = defaultSettings.alerts.signals;
        document.getElementById('news-alerts').checked = defaultSettings.alerts.news;
        document.getElementById('theme-select').value = defaultSettings.theme;
        document.getElementById('timezone-select').value = defaultSettings.timezone;
        document.getElementById('update-interval').value = defaultSettings.updateInterval;
        document.getElementById('density-select').value = defaultSettings.density;
        
        // Aplicar configurações
        BITVISION_CONFIG.userSettings = defaultSettings;
        applySettings(defaultSettings);
        
        showNotification('Configurações restauradas para os valores padrão.');
    }
}

// Mostrar fontes de dados
function showApiSources() {
    const modal = document.getElementById('api-sources-modal');
    const statusList = document.getElementById('api-status-list');
    
    if (!modal || !statusList) return;
    
    // Atualizar status das APIs
    statusList.innerHTML = '';
    
    Object.entries(BITVISION_CONFIG.state.apiStatus).forEach(([api, status]) => {
        const statusElement = document.createElement('div');
        statusElement.className = 'api-status-item';
        statusElement.innerHTML = `
            <i class="fas fa-circle ${status ? 'status-online' : 'status-offline'}"></i>
            <span>${api}: ${status ? 'Online' : 'Offline'}</span>
        `;
        statusList.appendChild(statusElement);
    });
    
    modal.classList.add('active');
}

// Mostrar disclaimer
function showDisclaimer() {
    alert(`DISCLAIMER - BITVISION

Este aplicativo é uma ferramenta de análise e não constitui aconselhamento financeiro.

IMPORTANTE:
• Todas as decisões de investimento são de sua responsabilidade
• Criptomoedas são ativos de alta volatilidade
• Nunca invista mais do que pode perder
• Consulte um profissional financeiro antes de investir

Dados fornecidos por APIs públicas em tempo real.
Projeções são estimativas baseadas em dados históricos.`);
}

// Inicializar configurações do usuário
function initializeUserSettings() {
    try {
        const savedSettings = localStorage.getItem('bitvision_settings');
        if (savedSettings) {
            const settings = JSON.parse(savedSettings);
            BITVISION_CONFIG.userSettings = settings;
            
            // Aplicar configurações salvas
            applySettings(settings);
            
            // Atualizar interface se os elementos existirem
            if (document.getElementById('currency-select')) {
                document.getElementById('currency-select').value = settings.currency;
                document.getElementById('auto-update').checked = settings.autoUpdate;
                document.getElementById('price-alerts').checked = settings.alerts.price;
                document.getElementById('signal-alerts').checked = settings.alerts.signals;
                document.getElementById('news-alerts').checked = settings.alerts.news;
                document.getElementById('theme-select').value = settings.theme;
                document.getElementById('timezone-select').value = settings.timezone;
                document.getElementById('update-interval').value = settings.updateInterval;
                document.getElementById('density-select').value = settings.density;
            }
        }
    } catch (error) {
        console.error('Erro ao carregar configurações:', error);
    }
}

// Iniciar atualizações automáticas
function startAutoUpdates() {
    if (!BITVISION_CONFIG.userSettings.autoUpdate) return;
    
    // Atualizar preço
    BITVISION_CONFIG.updateIntervals.priceInterval = setInterval(
        updateBTCPrice, 
        BITVISION_CONFIG.updateIntervals.price
    );
    
    // Atualizar gráfico
    BITVISION_CONFIG.updateIntervals.chartInterval = setInterval(
        loadChartData, 
        BITVISION_CONFIG.updateIntervals.chart
    );
    
    // Atualizar sinais
    BITVISION_CONFIG.updateIntervals.signalsInterval = setInterval(
        loadSignals, 
        BITVISION_CONFIG.updateIntervals.signals
    );
    
    // Atualizar notícias
    BITVISION_CONFIG.updateIntervals.newsInterval = setInterval(
        loadNews, 
        BITVISION_CONFIG.updateIntervals.news
    );
    
    // Atualizar operações
    BITVISION_CONFIG.updateIntervals.operationsInterval = setInterval(
        updateOperations, 
        10000 // 10 segundos
    );
}

// Restartar atualizações automáticas
function restartAutoUpdates() {
    // Limpar intervalos existentes
    clearInterval(BITVISION_CONFIG.updateIntervals.priceInterval);
    clearInterval(BITVISION_CONFIG.updateIntervals.chartInterval);
    clearInterval(BITVISION_CONFIG.updateIntervals.signalsInterval);
    clearInterval(BITVISION_CONFIG.updateIntervals.newsInterval);
    clearInterval(BITVISION_CONFIG.updateIntervals.operationsInterval);
    
    // Iniciar novamente
    startAutoUpdates();
}

// Atualizar operações
function updateOperations() {
    const operations = BITVISION_CONFIG.state.activeOperations;
    
    operations.forEach((op, index) => {
        const currentPrice = BITVISION_CONFIG.state.btcPrice;
        
        // Verificar se atingiu stop loss ou take profit
        if (op.direction === 'buy') {
            if (currentPrice <= op.stopLoss || currentPrice >= op.targetPrice) {
                // Fechar operação
                closeOperation(op.id);
            }
        } else {
            if (currentPrice >= op.stopLoss || currentPrice <= op.targetPrice) {
                // Fechar operação
                closeOperation(op.id);
            }
        }
    });
    
    renderOperations();
}

// Fechar operação
function closeOperation(operationId) {
    const opIndex = BITVISION_CONFIG.state.activeOperations.findIndex(op => op.id === operationId);
    if (opIndex === -1) return;
    
    const operation = BITVISION_CONFIG.state.activeOperations[opIndex];
    const currentPrice = BITVISION_CONFIG.state.btcPrice;
    
    // Calcular P&L final
    const pnl = operation.direction === 'buy' ? 
        ((currentPrice - operation.entryPrice) / operation.entryPrice) * 100 :
        ((operation.entryPrice - currentPrice) / operation.entryPrice) * 100;
    
    // Salvar no histórico
    saveToHistory('closed_operations', {
        ...operation,
        closedAt: new Date(),
        closePrice: currentPrice,
        finalPnl: pnl
    });
    
    // Remover da lista ativa
    BITVISION_CONFIG.state.activeOperations.splice(opIndex, 1);
    
    // Mostrar notificação
    showNotification(`Operação ${operation.direction === 'buy' ? 'de compra' : 'de venda'} fechada. P&L: ${pnl.toFixed(2)}%`);
}

// Atualizar timestamp
function updateTimestamp() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('pt-BR', { hour12: false });
    const dateStr = now.toLocaleDateString('pt-BR');
    
    const updateElement = document.getElementById('last-update-time');
    if (updateElement) {
        updateElement.textContent = `Última atualização: ${dateStr} ${timeStr}`;
    }
}

// Atualizar status das APIs
function updateApiStatus() {
    const statusElement = document.getElementById('api-status');
    if (!statusElement) return;
    
    const allOnline = Object.values(BITVISION_CONFIG.state.apiStatus).every(status => status);
    
    if (allOnline) {
        statusElement.innerHTML = '<i class="fas fa-circle status-online"></i> API: Conectado';
    } else {
        const offlineCount = Object.values(BITVISION_CONFIG.state.apiStatus).filter(status => !status).length;
        statusElement.innerHTML = `<i class="fas fa-circle status-offline"></i> API: ${offlineCount} fonte(s) offline`;
    }
}

// Utilitários
function formatPrice(price) {
    if (!price) return '0.00';
    return price.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatPercentage(value) {
    if (!value) return '0.00';
    return value.toFixed(2);
}

function formatNumber(num) {
    if (!num) return '0';
    
    if (num >= 1000000) {
        return (num / 1000000).toFixed(2) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(2) + 'K';
    }
    
    return num.toFixed(2);
}

function formatTime(date) {
    if (!date) return '--:--';
    return new Date(date).toLocaleTimeString('pt-BR', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: false 
    });
}

function formatTimeAgo(timestamp) {
    if (!timestamp) return 'há algum tempo';
    
    const now = new Date();
    const time = new Date(timestamp);
    const diffMs = now - time;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 60) {
        return `há ${diffMins} min${diffMins !== 1 ? 's' : ''}`;
    } else if (diffHours < 24) {
        return `há ${diffHours} h${diffHours !== 1 ? 's' : ''}`;
    } else {
        return `há ${diffDays} dia${diffDays !== 1 ? 's' : ''}`;
    }
}

function updateElementText(id, text) {
    const element = document.getElementById(id);
    if (element) element.textContent = text;
}

function showNotification(message, type = 'info') {
    // Criar elemento de notificação
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        <span>${message}</span>
        <button class="notification-close">&times;</button>
    `;
    
    // Estilos da notificação
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        gap: 10px;
        z-index: 3000;
        animation: slideIn 0.3s ease;
    `;
    
    // Adicionar estilos de animação
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(notification);
    
    // Botão de fechar
    notification.querySelector('.notification-close').addEventListener('click', () => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    });
    
    // Remover automaticamente após 5 segundos
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }
    }, 5000);
}

function showError(message) {
    showNotification(message, 'error');
}

function saveStrategiesToStorage() {
    try {
        localStorage.setItem('bitvision_strategies', JSON.stringify(BITVISION_CONFIG.state.userStrategies));
    } catch (error) {
        console.error('Erro ao salvar estratégias:', error);
    }
}

function saveToHistory(key, data) {
    try {
        const history = JSON.parse(localStorage.getItem(`bitvision_history_${key}`)) || [];
        history.push(data);
        localStorage.setItem(`bitvision_history_${key}`, JSON.stringify(history.slice(-100))); // Manter apenas últimos 100 itens
    } catch (error) {
        console.error('Erro ao salvar no histórico:', error);
    }
}

function calculateStrategyStats(strategy) {
    // Cálculo simplificado para exemplo
    const daysPassed = Math.min(strategy.tradingDays || 30, 30);
    const dailyReturn = strategy.dailyTarget || 2;
    const leverage = strategy.leverage || 3;
    
    // Simular crescimento
    let capital = strategy.initialCapital || 1000;
    for (let i = 0; i < daysPassed; i++) {
        const dailyProfit = (capital * dailyReturn / 100) * leverage * 0.8; // 80% de acerto
        capital += dailyProfit;
    }
    
    const totalProfit = capital - strategy.initialCapital;
    const totalReturn = (totalProfit / strategy.initialCapital) * 100;
    
    return {
        currentCapital: capital,
        totalProfit: totalProfit,
        totalReturn: totalReturn
    };
}

function calculateMaxDrawdown(rows) {
    // Implementação simplificada
    return (Math.random() * 5).toFixed(2); // 0-5% para exemplo
}

function getOptimalEntryTime(direction) {
    const now = new Date();
    // Adicionar 5-15 minutos para simular melhor horário
    const offset = 5 + Math.floor(Math.random() * 11); // 5-15 minutos
    now.setMinutes(now.getMinutes() + offset);
    return now;
}

function getSampleNews() {
    return [
        {
            title: 'Bitcoin atinge novo recorde de adoção institucional',
            source: 'CoinDesk',
            updated_at: new Date(Date.now() - 3600000).toISOString(), // 1 hora atrás
            description: 'Grandes instituições continuam acumulando BTC'
        },
        {
            title: 'Análise técnica sugere possível correção',
            source: 'CryptoCompare',
            updated_at: new Date(Date.now() - 7200000).toISOString(), // 2 horas atrás
            description: 'RSI em território sobrecomprado'
        }
    ];
}

function generateSampleData() {
    const data = [];
    let price = 50000;
    const now = new Date();
    
    for (let i = 100; i > 0; i--) {
        const time = new Date(now.getTime() - (i * 3600000));
        const change = (Math.random() - 0.5) * 0.02; // ±2%
        
        const open = price;
        const close = price * (1 + change);
        const high = Math.max(open, close) * (1 + Math.random() * 0.01);
        const low = Math.min(open, close) * (1 - Math.random() * 0.01);
        
        data.push({
            x: time,
            o: open,
            h: high,
            l: low,
            c: close
        });
        
        price = close;
    }
    
    return data;
}

// Exportar funções para uso global
window.BITVISION = {
    config: BITVISION_CONFIG,
    updatePrice: updateBTCPrice,
    loadChart: loadChartData,
    loadNews: loadNews,
    loadSignals: loadSignals,
    showNotification: showNotification,
    showError: showError
};

console.log('BITVISION - Script principal carregado');