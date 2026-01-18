// Serviço de projeção de velas
class ProjectionService {
    constructor() {
        this.lastCalculation = null;
    }

    calculateProjection(currentCandle, indicators, trend) {
        const { atr, ema9, ema21 } = indicators;
        const lastPrice = currentCandle.c;
        
        let projection;
        
        if (trend === 'bullish') {
            projection = {
                open: lastPrice,
                high: lastPrice + (atr * 0.6),
                low: lastPrice - (atr * 0.3),
                close: lastPrice + (atr * 0.4),
                trend: 'bullish'
            };
        } else if (trend === 'bearish') {
            projection = {
                open: lastPrice,
                high: lastPrice + (atr * 0.3),
                low: lastPrice - (atr * 0.6),
                close: lastPrice - (atr * 0.4),
                trend: 'bearish'
            };
        } else {
            projection = {
                open: lastPrice,
                high: lastPrice + (atr * 0.25),
                low: lastPrice - (atr * 0.25),
                close: lastPrice,
                trend: 'neutral'
            };
        }

        this.lastCalculation = {
            timestamp: new Date(),
            projection,
            indicators,
            trend
        };

        return projection;
    }

    calculateMultipleProjections(currentCandle, indicators, trend, count = 5) {
        const projections = [];
        let lastCandle = currentCandle;

        for (let i = 0; i < count; i++) {
            const projection = this.calculateProjection(lastCandle, indicators, trend);
            
            projections.push({
                x: new Date(lastCandle.x.getTime() + ((i + 1) * 3600000)),
                o: projection.open,
                h: projection.high,
                l: projection.low,
                c: projection.close,
                projected: true,
                sequence: i + 1
            });

            // Para a próxima iteração, usar o close como base
            lastCandle = {
                x: projections[i].x,
                o: projection.open,
                h: projection.high,
                l: projection.low,
                c: projection.close
            };
        }

        return projections;
    }

    getProjectionAccuracy(actualPrice, projectedPrice) {
        const difference = Math.abs(actualPrice - projectedPrice);
        const accuracy = Math.max(0, 100 - (difference / actualPrice * 100));
        return Math.round(accuracy * 100) / 100;
    }

    validateProjection(projection) {
        const { open, high, low, close } = projection;
        
        // Verificar validade básica
        if (high < low) return false;
        if (high < open || high < close) return false;
        if (low > open || low > close) return false;
        
        return true;
    }
}

window.ProjectionService = new ProjectionService();