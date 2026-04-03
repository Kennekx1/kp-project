// KP Project — Kaspi Парфюмерия с Stealth режимом

const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

// Подключаем stealth плагин
puppeteer.use(StealthPlugin());

const REVIEW_TO_SALES = 14; // 7% покупателей оставляют отзывы → ×14
const CATEGORY_URL = 'https://kaspi.kz/shop/c/perfumes/all/?sort=rating&sc=';

async function launchStealthBrowser() {
    return puppeteer.launch({
        headless: false, // Показываем браузер для отладки
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled',
            '--disable-dev-shm-usage',
            '--window-size=1280,720',
            '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        ],
        ignoreDefaultArgs: ['--enable-automation'],
        timeout: 60000
    });
}

async function testSingleProduct() {
    console.log('🚀 Testing Stealth Mode для Kaspi парфюмерии...');
    
    const browser = await launchStealthBrowser();
    
    try {
        const page = await browser.newPage();
        
        // Удаляем признаки автоматизации
        await page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            });
            
            // Скрываем automation флаги
            window.chrome = {
                runtime: {},
            };
            
            // Добавляем реальные свойства
            Object.defineProperty(navigator, 'plugins', {
                get: () => [1, 2, 3, 4, 5],
            });
        });
        
        // Устанавливаем viewport
        await page.setViewport({ width: 1280, height: 720 });
        
        console.log('1. Заходим на главную Kaspi...');
        await page.goto('https://kaspi.kz/', { waitUntil: 'networkidle2', timeout: 30000 });
        await new Promise(r => setTimeout(r, 3000));
        
        console.log('2. Переходим в каталог парфюмерии...');
        await page.goto(CATEGORY_URL, { waitUntil: 'networkidle2', timeout: 30000 });
        await new Promise(r => setTimeout(r, 5000));
        
        // Получаем первый товар
        const products = await page.evaluate(() => {
            const items = [];
            const cards = document.querySelectorAll('.item-card, [data-product-id]');
            
            cards.forEach((card, index) => {
                if (index >= 3) return; // Берём только первые 3
                
                const nameEl = card.querySelector('.item-card__name, .item-card__name-link');
                const linkEl = card.querySelector('a[href*="/p/"]');
                
                if (nameEl && linkEl) {
                    items.push({
                        name: nameEl.textContent.trim(),
                        url: linkEl.href
                    });
                }
            });
            
            return items;
        });
        
        console.log(`Найдено ${products.length} товаров:`, products.map(p => p.name));
        
        if (products.length === 0) {
            console.log('❌ Товары не найдены');
            return;
        }
        
        // Тестируем первый товар
        const testProduct = products[0];
        console.log(`\n3. Тестируем товар: ${testProduct.name}`);
        console.log(`   URL: ${testProduct.url}`);
        
        await page.goto(testProduct.url, { waitUntil: 'networkidle2', timeout: 30000 });
        await new Promise(r => setTimeout(r, 5000));
        
        // Проверяем что загрузилось
        const pageCheck = await page.evaluate(() => {
            const isError = document.querySelector('.error, ._maintenance');
            const hasReviews = document.querySelector('[data-testid*="review"], .review, [class*="review"]');
            const reviewsTab = document.querySelector('[href*="reviews"], [data-tab="reviews"]');
            
            return {
                isError: !!isError,
                errorText: isError ? isError.textContent.trim() : '',
                hasReviews: !!hasReviews,
                reviewsTab: !!reviewsTab,
                title: document.title,
                url: window.location.href
            };
        });
        
        console.log('\n📊 Результат:');
        console.log('  - Ошибка 404:', pageCheck.isError);
        if (pageCheck.isError) {
            console.log('  - Текст ошибки:', pageCheck.errorText);
        }
        console.log('  - Есть отзывы:', pageCheck.hasReviews);
        console.log('  - Вкладка отзывов:', pageCheck.reviewsTab);
        console.log('  - Заголовок:', pageCheck.title);
        
        if (!pageCheck.isError) {
            console.log('\n✅ Успех! Товар загрузился без блокировки');
            
            // Ищем отзывы
            const reviewsInfo = await page.evaluate(() => {
                // Ищем количество отзывов в разных местах
                const selectors = [
                    '[data-testid*="reviews"]',
                    '.reviews-count',
                    '[class*="review"][class*="count"]',
                    'a[href*="reviews"]',
                    '[data-tab="reviews"]'
                ];
                
                const results = [];
                selectors.forEach(sel => {
                    const elements = document.querySelectorAll(sel);
                    elements.forEach(el => {
                        const text = el.textContent.trim();
                        if (text.match(/\d+.*отзыв/i) || text.match(/review/i)) {
                            results.push({ selector: sel, text });
                        }
                    });
                });
                
                return results;
            });
            
            console.log('\n📝 Найденные отзывы:', reviewsInfo);
        }
        
        console.log('\n⏳ Ждём 10 секунд для ручной проверки...');
        await new Promise(r => setTimeout(r, 10000));
        
    } catch (error) {
        console.error('❌ Ошибка:', error.message);
    } finally {
        await browser.close();
    }
}

// Проверяем есть ли stealth плагин
console.log('🔍 Проверяем наличие puppeteer-extra...');
testSingleProduct().catch(console.error);