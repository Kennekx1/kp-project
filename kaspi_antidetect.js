// KP Project — Kaspi Парфюмерия с анти-детект (без плагинов)

const puppeteer = require('puppeteer');

async function launchAntiDetectBrowser() {
    return puppeteer.launch({
        headless: false, // Показываем браузер
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled',
            '--exclude-switches=enable-automation',
            '--disable-extensions-except=/path/to/extension',
            '--disable-extensions',
            '--disable-dev-shm-usage',
            '--disable-background-timer-throttling',
            '--disable-backgrounding-occluded-windows',
            '--disable-renderer-backgrounding',
            '--disable-features=TranslateUI',
            '--disable-ipc-flooding-protection',
            '--window-size=1366,768',
            '--start-maximized'
        ],
        ignoreDefaultArgs: [
            '--enable-automation',
            '--enable-blink-features=IdleDetection'
        ],
        timeout: 60000
    });
}

async function testKaspiAccess() {
    console.log('🚀 Тестируем доступ к Kaspi парфюмерии (анти-детект)...');
    
    const browser = await launchAntiDetectBrowser();
    
    try {
        const page = await browser.newPage();
        
        // Переопределяем navigator.webdriver
        await page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            });
            
            // Убираем automation флаги
            delete navigator.__proto__.webdriver;
            
            // Добавляем реальные свойства браузера
            window.chrome = {
                runtime: {},
                loadTimes: function() {},
                csi: function() {},
                app: {}
            };
            
            // Переопределяем permissions
            const originalQuery = window.navigator.permissions.query;
            window.navigator.permissions.query = (parameters) => (
                parameters.name === 'notifications' ?
                    Promise.resolve({ state: Notification.permission }) :
                    originalQuery(parameters)
            );
            
            // Скрываем PhantomJS
            window.callPhantom = undefined;
            window._phantom = undefined;
            
            // Добавляем реальные плагины
            Object.defineProperty(navigator, 'plugins', {
                get: () => [
                    {
                        0: {type: "application/x-google-chrome-pdf", suffixes: "pdf", description: "Portable Document Format"},
                        description: "Portable Document Format",
                        filename: "internal-pdf-viewer",
                        length: 1,
                        name: "Chrome PDF Plugin"
                    }
                ],
            });
            
            // Языки
            Object.defineProperty(navigator, 'languages', {
                get: () => ['ru-RU', 'ru', 'en-US', 'en'],
            });
        });
        
        // Устанавливаем реальный User-Agent
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        await page.setViewport({ 
            width: 1366, 
            height: 768,
            deviceScaleFactor: 1
        });
        
        // Добавляем дополнительные заголовки
        await page.setExtraHTTPHeaders({
            'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate, br',
            'DNT': '1',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1',
        });
        
        console.log('1. Заходим на главную Kaspi...');
        await page.goto('https://kaspi.kz/', { 
            waitUntil: 'networkidle0', 
            timeout: 30000 
        });
        
        // Ждём и имитируем человеческое поведение
        await new Promise(r => setTimeout(r, 2000));
        await page.mouse.move(100, 100);
        await new Promise(r => setTimeout(r, 1000));
        
        console.log('2. Переходим в магазин...');
        
        // Пытаемся кликнуть по ссылке Магазин
        try {
            await page.click('a[href="/shop"], a[href*="shop"]');
            await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 });
        } catch (e) {
            console.log('   Прямой переход к парфюмерии...');
        }
        
        await new Promise(r => setTimeout(r, 2000));
        
        console.log('3. Заходим в каталог парфюмерии...');
        await page.goto('https://kaspi.kz/shop/c/perfumes/', { 
            waitUntil: 'networkidle0', 
            timeout: 30000 
        });
        
        await new Promise(r => setTimeout(r, 3000));
        
        // Проверяем что загрузилось
        const catalogCheck = await page.evaluate(() => {
            const isError = document.querySelector('.error, ._maintenance');
            const hasProducts = document.querySelector('.item-card, [data-product-id]');
            
            return {
                isError: !!isError,
                hasProducts: !!hasProducts,
                title: document.title,
                url: window.location.href
            };
        });
        
        console.log('\n📊 Проверка каталога:');
        console.log('  - Ошибка:', catalogCheck.isError);
        console.log('  - Есть товары:', catalogCheck.hasProducts);
        console.log('  - URL:', catalogCheck.url);
        
        if (catalogCheck.hasProducts) {
            // Получаем товары
            const products = await page.evaluate(() => {
                const items = [];
                const cards = document.querySelectorAll('.item-card, [data-product-id]');
                
                for (let i = 0; i < Math.min(3, cards.length); i++) {
                    const card = cards[i];
                    const nameEl = card.querySelector('.item-card__name, .item-card__name-link, h3, .title');
                    const linkEl = card.querySelector('a[href*="/p/"]');
                    const priceEl = card.querySelector('.price, .item-card__price, [class*="price"]');
                    
                    if (nameEl && linkEl) {
                        items.push({
                            name: nameEl.textContent.trim(),
                            url: linkEl.href,
                            price: priceEl ? priceEl.textContent.trim() : 'н/д'
                        });
                    }
                }
                
                return items;
            });
            
            console.log(`\n✅ Найдено ${products.length} товаров:`, products);
            
            if (products.length > 0) {
                // Тестируем первый товар
                const testProduct = products[0];
                console.log(`\n4. Тестируем товар: ${testProduct.name.substring(0, 50)}...`);
                
                // Скроллим немного для имитации
                await page.evaluate(() => window.scrollBy(0, 200));
                await new Promise(r => setTimeout(r, 1000));
                
                await page.goto(testProduct.url, { 
                    waitUntil: 'networkidle0', 
                    timeout: 30000 
                });
                
                await new Promise(r => setTimeout(r, 3000));
                
                // Проверяем товар
                const productCheck = await page.evaluate(() => {
                    const isError = document.querySelector('.error, ._maintenance');
                    const hasReviews = document.querySelector('[class*="review"], [data-testid*="review"]');
                    const reviewsCount = document.querySelector('[href*="review"], .reviews, [class*="reviews"]');
                    
                    return {
                        isError: !!isError,
                        errorText: isError ? isError.textContent.substring(0, 100) : '',
                        hasReviews: !!hasReviews,
                        reviewsCount: reviewsCount ? reviewsCount.textContent.trim() : '',
                        title: document.title,
                        bodyText: document.body.textContent.substring(0, 200)
                    };
                });
                
                console.log('\n📊 Результат товара:');
                console.log('  - Блокировка:', productCheck.isError);
                if (productCheck.isError) {
                    console.log('  - Текст ошибки:', productCheck.errorText);
                }
                console.log('  - Есть отзывы:', productCheck.hasReviews);
                console.log('  - Инфо отзывов:', productCheck.reviewsCount);
                console.log('  - Заголовок:', productCheck.title);
                
                if (!productCheck.isError) {
                    console.log('\n🎉 УСПЕХ! Страница товара загрузилась!');
                } else {
                    console.log('\n❌ Товар заблокирован');
                }
            }
        } else {
            console.log('\n❌ Каталог не загрузился или заблокирован');
        }
        
        console.log('\n⏳ Держим браузер открытым 15 сек для проверки...');
        await new Promise(r => setTimeout(r, 15000));
        
    } catch (error) {
        console.error('❌ Ошибка:', error.message);
    } finally {
        await browser.close();
    }
}

testKaspiAccess().catch(console.error);