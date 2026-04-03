// KP Project — Тест реальной ссылки Kaspi парфюмерии

const puppeteer = require('puppeteer');

const REAL_PERFUME_URL = 'https://kaspi.kz/shop/search/?text=парфюмерия&q=%3AavailableInZones%3AMagnum_ZONE1%3Acategory%3APerfumes&sort=relevance&filteredByCategory=false&sc=';

async function testRealKaspiUrl() {
    console.log('🚀 Тестируем РЕАЛЬНУЮ ссылку Kaspi парфюмерии...');
    console.log('URL:', REAL_PERFUME_URL);
    
    const browser = await puppeteer.launch({
        headless: false, // Показываем браузер для отладки
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled',
            '--exclude-switches=enable-automation',
            '--window-size=1366,768'
        ],
        ignoreDefaultArgs: ['--enable-automation'],
        timeout: 60000
    });
    
    try {
        const page = await browser.newPage();
        
        // Анти-детект setup
        await page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            });
            
            window.chrome = {
                runtime: {},
                loadTimes: function() {},
                csi: function() {}
            };
        });
        
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1366, height: 768 });
        
        console.log('\n1. Заходим на реальную ссылку парфюмерии...');
        await page.goto(REAL_PERFUME_URL, { 
            waitUntil: 'networkidle2', 
            timeout: 30000 
        });
        
        await new Promise(r => setTimeout(r, 5000)); // Ждём полной загрузки
        
        // Проверяем что загрузилось
        const pageAnalysis = await page.evaluate(() => {
            // Проверяем на ошибки
            const errorBlock = document.querySelector('.error, ._maintenance, .not-found');
            
            // Ищем товары
            const productCards = document.querySelectorAll('.item-card, [data-product-id], .product-card, [class*="product"], [class*="item"]');
            
            // Анализируем страницу
            const products = [];
            productCards.forEach((card, index) => {
                if (index >= 5) return; // Берём первые 5
                
                const nameEl = card.querySelector('.item-card__name, .product-name, .title, h3, a[href*="/p/"]');
                const priceEl = card.querySelector('.price, .item-card__price, [class*="price"]');
                const linkEl = card.querySelector('a[href*="/p/"]');
                const reviewsEl = card.querySelector('[class*="review"], .reviews, .rating');
                
                if (nameEl) {
                    products.push({
                        name: nameEl.textContent?.trim()?.substring(0, 80) || 'Нет названия',
                        price: priceEl?.textContent?.trim() || 'Нет цены',
                        url: linkEl?.href || 'Нет ссылки',
                        reviews: reviewsEl?.textContent?.trim() || 'Нет отзывов'
                    });
                }
            });
            
            return {
                isError: !!errorBlock,
                errorText: errorBlock?.textContent?.trim() || '',
                productsFound: productCards.length,
                products: products,
                title: document.title,
                url: window.location.href,
                bodyText: document.body.textContent.substring(0, 300)
            };
        });
        
        console.log('\n📊 АНАЛИЗ СТРАНИЦЫ:');
        console.log('✅ Заголовок:', pageAnalysis.title);
        console.log('✅ URL:', pageAnalysis.url);
        console.log('❌ Ошибка блокировки:', pageAnalysis.isError);
        
        if (pageAnalysis.isError) {
            console.log('❌ Текст ошибки:', pageAnalysis.errorText);
            console.log('📄 Содержимое страницы:', pageAnalysis.bodyText);
            return;
        }
        
        console.log('🛍️ Найдено товаров:', pageAnalysis.productsFound);
        
        if (pageAnalysis.products.length > 0) {
            console.log('\n📋 НАЙДЕННЫЕ ТОВАРЫ:');
            pageAnalysis.products.forEach((product, i) => {
                console.log(`${i + 1}. ${product.name}`);
                console.log(`   Цена: ${product.price}`);
                console.log(`   Отзывы: ${product.reviews}`);
                console.log(`   URL: ${product.url}`);
                console.log('');
            });
            
            // Тестируем первый товар
            const firstProduct = pageAnalysis.products.find(p => p.url !== 'Нет ссылки');
            
            if (firstProduct && firstProduct.url.includes('/p/')) {
                console.log('🎯 ТЕСТИРУЕМ ПЕРВЫЙ ТОВАР:');
                console.log('Название:', firstProduct.name);
                console.log('URL:', firstProduct.url);
                
                await page.goto(firstProduct.url, { 
                    waitUntil: 'networkidle2', 
                    timeout: 30000 
                });
                
                await new Promise(r => setTimeout(r, 3000));
                
                const productAnalysis = await page.evaluate(() => {
                    const isError = document.querySelector('.error, ._maintenance');
                    const priceEl = document.querySelector('.price, [class*="price"]');
                    const reviewsEl = document.querySelector('[class*="review"], .reviews');
                    const reviewsTab = document.querySelector('[href*="reviews"], [data-tab="reviews"]');
                    
                    // Ищем количество отзывов
                    const reviewsCountElements = Array.from(document.querySelectorAll('*')).filter(el => {
                        const text = el.textContent || '';
                        return text.match(/\\d+.*отзыв/i) || text.match(/\\d+.*review/i);
                    });
                    
                    return {
                        isError: !!isError,
                        errorText: isError?.textContent?.trim() || '',
                        hasPrice: !!priceEl,
                        priceText: priceEl?.textContent?.trim() || '',
                        hasReviews: !!reviewsEl,
                        hasReviewsTab: !!reviewsTab,
                        reviewsCounts: reviewsCountElements.map(el => el.textContent?.trim()).slice(0, 3),
                        title: document.title,
                        url: window.location.href
                    };
                });
                
                console.log('\n📊 АНАЛИЗ ТОВАРА:');
                console.log('❌ Блокировка:', productAnalysis.isError);
                
                if (productAnalysis.isError) {
                    console.log('❌ Ошибка:', productAnalysis.errorText);
                    console.log('🚫 ТОВАР ЗАБЛОКИРОВАН!');
                } else {
                    console.log('✅ ТОВАР ЗАГРУЗИЛСЯ!');
                    console.log('💰 Цена найдена:', productAnalysis.hasPrice, '→', productAnalysis.priceText);
                    console.log('⭐ Отзывы найдены:', productAnalysis.hasReviews);
                    console.log('📝 Вкладка отзывов:', productAnalysis.hasReviewsTab);
                    console.log('🔢 Счётчики отзывов:', productAnalysis.reviewsCounts);
                    console.log('📄 Заголовок:', productAnalysis.title);
                }
            }
        } else {
            console.log('❌ ТОВАРЫ НЕ НАЙДЕНЫ');
            console.log('Возможно нужно ждать дольше или изменить селекторы');
        }
        
        console.log('\n⏳ Держим браузер открытым 10 секунд...');
        await new Promise(r => setTimeout(r, 10000));
        
    } catch (error) {
        console.error('❌ КРИТИЧЕСКАЯ ОШИБКА:', error.message);
        console.error('Stack:', error.stack);
    } finally {
        await browser.close();
        console.log('\n✅ Тест завершён');
    }
}

testRealKaspiUrl().catch(console.error);