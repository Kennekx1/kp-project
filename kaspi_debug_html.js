// KP Project — Дебаг HTML структуры Kaspi парфюмерии

const puppeteer = require('puppeteer');
const fs = require('fs');

const REAL_PERFUME_URL = 'https://kaspi.kz/shop/search/?text=парфюмерия&q=%3AavailableInZones%3AMagnum_ZONE1%3Acategory%3APerfumes&sort=relevance&filteredByCategory=false&sc=';

async function debugKaspiHTML() {
    console.log('🔍 ДЕБАГ HTML структуры Kaspi парфюмерии...');
    
    const browser = await puppeteer.launch({
        headless: false, // Показываем браузер
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled',
            '--window-size=1366,768'
        ],
        ignoreDefaultArgs: ['--enable-automation'],
        timeout: 60000
    });
    
    try {
        const page = await browser.newPage();
        
        // Анти-детект
        await page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => undefined,
            });
        });
        
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1366, height: 768 });
        
        console.log('1. Загружаем страницу парфюмерии...');
        await page.goto(REAL_PERFUME_URL, { 
            waitUntil: 'networkidle2', 
            timeout: 30000 
        });
        
        await new Promise(r => setTimeout(r, 5000)); // Ждём полной загрузки
        
        // Скроллим чтобы подгрузить товары
        console.log('2. Скроллим для подгрузки товаров...');
        for (let i = 0; i < 3; i++) {
            await page.evaluate(() => window.scrollBy(0, 1000));
            await new Promise(r => setTimeout(r, 1500));
        }
        
        // ДЕБАГ 1: Сохраняем полный HTML
        console.log('3. Сохраняем HTML страницы...');
        const fullHTML = await page.content();
        fs.writeFileSync('/tmp/kaspi_perfume_full.html', fullHTML);
        console.log('   ✅ HTML сохранён: /tmp/kaspi_perfume_full.html');
        
        // ДЕБАГ 2: Ищем все возможные контейнеры товаров
        console.log('4. Ищем контейнеры товаров...');
        const containerAnalysis = await page.evaluate(() => {
            const possibleContainers = [
                'div[class*="item"]',
                'div[class*="product"]', 
                'div[class*="card"]',
                'article',
                '[data-testid]',
                'div[class*="good"]',
                'div[class*="tile"]',
                'li',
                'a[href*="/p/"]'
            ];
            
            const results = [];
            possibleContainers.forEach(selector => {
                const elements = document.querySelectorAll(selector);
                if (elements.length > 10) { // Если много элементов, вероятно это товары
                    const sample = elements[0];
                    results.push({
                        selector: selector,
                        count: elements.length,
                        className: sample?.className || '',
                        tagName: sample?.tagName || '',
                        hasLink: !!sample?.querySelector('a[href*="/p/"]'),
                        hasPrice: !!sample?.querySelector('[class*="price"], [class*="cost"]'),
                        sampleHTML: sample?.outerHTML?.substring(0, 200) || ''
                    });
                }
            });
            
            return results.sort((a, b) => b.count - a.count); // Сортируем по количеству
        });
        
        console.log('📊 НАЙДЕННЫЕ КОНТЕЙНЕРЫ ТОВАРОВ:');
        containerAnalysis.forEach((container, i) => {
            console.log(`${i + 1}. ${container.selector}`);
            console.log(`   Количество: ${container.count}`);
            console.log(`   Класс: ${container.className}`);
            console.log(`   Есть ссылка: ${container.hasLink}`);
            console.log(`   Есть цена: ${container.hasPrice}`);
            console.log(`   HTML: ${container.sampleHTML}...`);
            console.log('');
        });
        
        // ДЕБАГ 3: Анализируем самый перспективный контейнер
        if (containerAnalysis.length > 0) {
            const bestContainer = containerAnalysis[0];
            console.log(`5. Анализируем лучший контейнер: ${bestContainer.selector}`);
            
            const detailedAnalysis = await page.evaluate((selector) => {
                const elements = document.querySelectorAll(selector);
                const samples = [];
                
                for (let i = 0; i < Math.min(3, elements.length); i++) {
                    const element = elements[i];
                    
                    // Ищем название
                    const nameSelectors = ['h3', '.title', '[class*="name"]', '[class*="title"]', 'a[href*="/p/"]'];
                    let name = '';
                    for (const sel of nameSelectors) {
                        const nameEl = element.querySelector(sel);
                        if (nameEl && nameEl.textContent.trim()) {
                            name = nameEl.textContent.trim();
                            break;
                        }
                    }
                    
                    // Ищем цену
                    const priceSelectors = ['[class*="price"]', '[class*="cost"]', '.price', '.cost'];
                    let price = '';
                    for (const sel of priceSelectors) {
                        const priceEl = element.querySelector(sel);
                        if (priceEl && priceEl.textContent.trim()) {
                            price = priceEl.textContent.trim();
                            break;
                        }
                    }
                    
                    // Ищем ссылку
                    const linkEl = element.querySelector('a[href*="/p/"]');
                    const url = linkEl ? linkEl.href : '';
                    
                    samples.push({
                        index: i,
                        name: name.substring(0, 80),
                        price: price.substring(0, 30),
                        url: url.substring(0, 100),
                        outerHTML: element.outerHTML.substring(0, 500)
                    });
                }
                
                return samples;
            }, bestContainer.selector);
            
            console.log('🔬 ДЕТАЛЬНЫЙ АНАЛИЗ ТОВАРОВ:');
            detailedAnalysis.forEach(sample => {
                console.log(`Товар ${sample.index + 1}:`);
                console.log(`   Название: ${sample.name || 'НЕ НАЙДЕНО'}`);
                console.log(`   Цена: ${sample.price || 'НЕ НАЙДЕНО'}`);
                console.log(`   URL: ${sample.url || 'НЕ НАЙДЕНО'}`);
                console.log(`   HTML: ${sample.outerHTML}...`);
                console.log('');
            });
            
            // Сохраняем структуру лучшего контейнера
            const containerHTML = await page.evaluate((selector) => {
                const elements = document.querySelectorAll(selector);
                const samples = [];
                for (let i = 0; i < Math.min(3, elements.length); i++) {
                    samples.push(elements[i].outerHTML);
                }
                return samples;
            }, bestContainer.selector);
            
            fs.writeFileSync('/tmp/kaspi_containers.html', 
                containerHTML.map((html, i) => `<!-- ТОВАР ${i + 1} -->\\n${html}\\n\\n`).join(''));
            console.log('   ✅ Структуры контейнеров сохранены: /tmp/kaspi_containers.html');
        }
        
        console.log('⏳ Держим браузер открытым 15 секунд для визуального анализа...');
        await new Promise(r => setTimeout(r, 15000));
        
    } catch (error) {
        console.error('❌ ОШИБКА ДЕБАГА:', error.message);
    } finally {
        await browser.close();
        console.log('✅ Дебаг завершён. Проверяй файлы:');
        console.log('   - /tmp/kaspi_perfume_full.html');
        console.log('   - /tmp/kaspi_containers.html');
    }
}

debugKaspiHTML().catch(console.error);