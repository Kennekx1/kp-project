// KP Project — Kaspi Парфюмерия Парсер (MVP)
// Парсим топ парфюмерию с Kaspi.kz, собираем отзывы с датами, считаем продажи

const puppeteer = require('puppeteer');
require('dns').setDefaultResultOrder('ipv4first');

const REVIEW_TO_SALES = 14; // 7% покупателей оставляют отзывы → ×14
const CATEGORY_URL = 'https://kaspi.kz/shop/c/perfumes/all/?sort=rating&sc=';
const MAX_PRODUCTS = 30;

async function launchBrowser() {
    return puppeteer.launch({
        headless: 'new',
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--window-size=1920,1080'
        ],
        timeout: 30000
    });
}

// Шаг 1: Собираем список товаров из категории
async function getProductList(page) {
    console.log('[1/3] Собираем список товаров...');
    await page.goto(CATEGORY_URL, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 3000));

    // Скроллим для подгрузки
    for (let i = 0; i < 5; i++) {
        await page.evaluate(() => window.scrollBy(0, 1000));
        await new Promise(r => setTimeout(r, 1500));
    }

    const products = await page.evaluate(() => {
        const items = [];
        const cards = document.querySelectorAll('.item-card, [data-product-id]');
        cards.forEach(card => {
            const nameEl = card.querySelector('.item-card__name, .item-card__name-link');
            const priceEl = card.querySelector('.item-card__prices-price');
            const linkEl = card.querySelector('a[href*="/p/"]');
            const ratingEl = card.querySelector('.rating');
            const reviewsEl = card.querySelector('.item-card__reviews');

            if (nameEl && linkEl) {
                const reviewsText = reviewsEl ? reviewsEl.textContent.trim() : '0';
                const reviewsMatch = reviewsText.match(/(\d+)/);
                items.push({
                    name: nameEl.textContent.trim().substring(0, 100),
                    price: priceEl ? parseInt(priceEl.textContent.replace(/\D/g, '')) || 0 : 0,
                    url: linkEl.href,
                    totalReviews: reviewsMatch ? parseInt(reviewsMatch[1]) : 0,
                    rating: ratingEl ? parseFloat(ratingEl.textContent) || 0 : 0,
                });
            }
        });
        return items;
    });

    console.log(`   Найдено ${products.length} товаров`);
    return products.slice(0, MAX_PRODUCTS);
}

// Шаг 2: Парсим отзывы с датами для каждого товара
async function getProductReviews(page, product) {
    try {
        const reviewUrl = product.url.includes('?') 
            ? product.url + '&tab=reviews' 
            : product.url + '?tab=reviews';
        
        await page.goto(reviewUrl, { waitUntil: 'networkidle2', timeout: 20000 });
        await new Promise(r => setTimeout(r, 2000));

        // Кликаем "Показать ещё" если есть
        for (let i = 0; i < 3; i++) {
            const moreBtn = await page.$('.reviews__show-more, [data-show-more]');
            if (moreBtn) {
                await moreBtn.click();
                await new Promise(r => setTimeout(r, 1500));
            } else break;
        }

        const reviews = await page.evaluate(() => {
            const results = [];
            const reviewEls = document.querySelectorAll('.review, .reviews__item');
            reviewEls.forEach(el => {
                const dateEl = el.querySelector('.review__date, .reviews__date, time');
                const textEl = el.querySelector('.review__text, .reviews__text');
                const ratingEl = el.querySelector('.rating, .review__rating');

                if (dateEl) {
                    results.push({
                        date: dateEl.textContent.trim(),
                        text: textEl ? textEl.textContent.trim().substring(0, 200) : '',
                        rating: ratingEl ? parseFloat(ratingEl.textContent) || 0 : 0,
                    });
                }
            });
            return results;
        });

        return reviews;
    } catch (e) {
        console.log(`   Ошибка парсинга отзывов: ${e.message}`);
        return [];
    }
}

// Шаг 3: Анализируем и считаем продажи
function analyzeReviews(product, reviews) {
    const now = new Date();
    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    // Парсим даты отзывов
    let monthlyReviews = 0;
    for (const review of reviews) {
        const date = parseDate(review.date);
        if (date && date >= monthAgo) {
            monthlyReviews++;
        }
    }

    const estimatedSales = monthlyReviews * REVIEW_TO_SALES;
    const estimatedRevenue = estimatedSales * product.price;

    return {
        ...product,
        reviewsLastMonth: monthlyReviews,
        estimatedSales,
        estimatedRevenue,
        reviewsTotal: reviews.length,
    };
}

function parseDate(dateStr) {
    if (!dateStr) return null;
    
    // Формат: "15 марта 2026" или "15.03.2026"
    const months = {
        'январ': 0, 'феврал': 1, 'март': 2, 'апрел': 3,
        'мая': 4, 'май': 4, 'июн': 5, 'июл': 6, 'август': 7,
        'сентябр': 8, 'октябр': 9, 'ноябр': 10, 'декабр': 11
    };

    // Попробуем формат "DD.MM.YYYY"
    const dotMatch = dateStr.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
    if (dotMatch) {
        return new Date(parseInt(dotMatch[3]), parseInt(dotMatch[2]) - 1, parseInt(dotMatch[1]));
    }

    // Попробуем формат "DD месяц YYYY"
    for (const [key, monthIdx] of Object.entries(months)) {
        if (dateStr.toLowerCase().includes(key)) {
            const dayMatch = dateStr.match(/(\d{1,2})/);
            const yearMatch = dateStr.match(/(\d{4})/);
            if (dayMatch && yearMatch) {
                return new Date(parseInt(yearMatch[1]), monthIdx, parseInt(dayMatch[1]));
            }
        }
    }

    return null;
}

// Main
async function main() {
    console.log('🚀 KP Parser — Kaspi Парфюмерия MVP');
    console.log(`Коэффициент: 1 отзыв = ${REVIEW_TO_SALES} продаж (7%)\n`);

    const browser = await launchBrowser();
    
    try {
        const page = await browser.newPage();
        await page.setViewport({ width: 1920, height: 1080 });

        // Шаг 1: Список товаров
        const products = await getProductList(page);
        
        if (products.length === 0) {
            console.log('❌ Не удалось найти товары. Возможно нужно обновить селекторы.');
            
            // Сохраняем HTML для анализа
            const html = await page.content();
            require('fs').writeFileSync('debug_kaspi.html', html);
            console.log('   Сохранён debug_kaspi.html для анализа');
            return;
        }

        // Шаг 2: Парсим отзывы
        console.log(`\n[2/3] Парсим отзывы для ${products.length} товаров...`);
        const results = [];
        
        for (let i = 0; i < products.length; i++) {
            const product = products[i];
            process.stdout.write(`   ${i + 1}/${products.length}: ${product.name.substring(0, 50)}...`);
            
            const reviews = await getProductReviews(page, product);
            const analyzed = analyzeReviews(product, reviews);
            results.push(analyzed);
            
            console.log(` → ${reviews.length} отзывов, ~${analyzed.estimatedSales} продаж/мес`);
            
            // Пауза между запросами
            await new Promise(r => setTimeout(r, 2000 + Math.random() * 2000));
        }

        // Шаг 3: Сортируем и выводим
        results.sort((a, b) => b.estimatedSales - a.estimatedSales);

        console.log('\n[3/3] 📊 РЕЗУЛЬТАТЫ:\n');
        console.log('=' .repeat(80));
        console.log('Топ продаваемой парфюмерии на Kaspi.kz');
        console.log('=' .repeat(80));

        for (let i = 0; i < results.length; i++) {
            const r = results[i];
            console.log(`${i + 1}. ${r.name}`);
            console.log(`   Цена: ${r.price.toLocaleString()} ₸ | Отзывов за месяц: ${r.reviewsLastMonth} | ~Продаж: ${r.estimatedSales} | ~Выручка: ${r.estimatedRevenue.toLocaleString()} ₸`);
        }

        // Сохраняем результаты
        const fs = require('fs');
        fs.mkdirSync('data', { recursive: true });
        fs.writeFileSync('data/results.json', JSON.stringify(results, null, 2));
        console.log('\n✅ Результаты сохранены в data/results.json');

        // CSV для Google Sheets
        const csv = [
            'Название,Цена,Рейтинг,Всего отзывов,Отзывов за месяц,~Продаж за месяц,~Выручка за месяц',
            ...results.map(r => 
                `"${r.name.replace(/"/g, '""')}",${r.price},${r.rating},${r.totalReviews},${r.reviewsLastMonth},${r.estimatedSales},${r.estimatedRevenue}`
            )
        ].join('\n');
        fs.writeFileSync('data/results.csv', csv);
        console.log('✅ CSV сохранён в data/results.csv');

    } finally {
        await browser.close();
    }
}

main().catch(console.error);
