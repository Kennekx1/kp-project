# KP Project (Kaspi Parser)

🇰🇿 **Kaspi.kz Marketplace Analytics System**

Парсинг и анализ продаж товаров на Kaspi.kz через анализ отзывов покупателей.

## 🎯 Цель проекта

Создание системы аналитики продаж для **парфюмерии на Kaspi.kz**:
- Сбор отзывов за последний месяц
- Оценка количества продаж по формуле: **1 отзыв = 14 продаж** (7% конверсия)
- Расчёт примерной выручки по товарам
- Экспорт результатов в Google Sheets + CSV/JSON

## 📊 Методология

### Конверсия отзывы → продажи
- **Amazon**: 1-3% покупателей оставляют отзывы  
- **Zalando**: ~3%
- **General e-commerce**: 5-10%
- **Kaspi.kz**: принято **7%** (консервативная оценка)
- **Коэффициент**: ×14 для расчёта продаж

### Сбор данных
- Парсинг категории парфюмерии
- Анализ отзывов за последние 30 дней  
- Извлечение: название, цена, количество отзывов
- Расчёт: ~продажи = отзывы × 14, ~выручка = продажи × цена

## 🛠 Технический стек

- **Node.js** + Puppeteer (headless браузер)
- **Anti-detection**: stealth режим для обхода Cloudflare
- **Export**: Google Sheets API, CSV, JSON
- **Target**: 20-30 товаров для MVP

## 📁 Структура файлов

```
kp/
├── kaspi_scraper.js        # Основной скрипт парсера
├── kaspi_debug_html.js     # Дебаг HTML структуры
├── kaspi_test_real.js      # Тест с реальными ссылками
├── kaspi_antidetect.js     # Продвинутый анти-детект
├── kaspi_stealth.js        # Stealth режим (требует плагины)
├── debug_single_product.js # Отладка одного товара
├── data/                   # Результаты парсинга
│   ├── results.json
│   └── results.csv
└── README.md
```

## 🚀 Использование

### Быстрый старт
```bash
# Установка зависимостей (используется из n8n проекта)
ln -s /path/to/n8n/node_modules ./node_modules

# Основной парсинг
node kaspi_scraper.js

# Дебаг HTML структуры
node kaspi_debug_html.js

# Тест конкретной категории
node kaspi_test_real.js
```

### Конфигурация
```javascript
const REVIEW_TO_SALES = 14; // Коэффициент конверсии
const MAX_PRODUCTS = 30;    // Максимум товаров для анализа
const CATEGORY_URL = 'https://kaspi.kz/shop/search/?text=парфюмерия&q=...';
```

## 🔧 Технические детали

### Антибот защита Kaspi.kz
- **Cloudflare** фильтрация
- **TLS fingerprinting**
- **Headless browser detection**

### Решения
- Отключение `webdriver` флагов
- Реальные User-Agent заголовки
- Имитация человеческого поведения
- Случайные паузы между запросами

### Селекторы (в процессе отладки)
```javascript
// Товары в каталоге
const productSelectors = [
    '.item-card',
    '[data-product-id]',
    'div[class*="product"]'
];

// Отзывы на странице товара  
const reviewSelectors = [
    '[data-testid="review"]',
    '.review-item', 
    '.reviews__item'
];
```

## 📈 Ожидаемый результат

### Google Sheets таблица
| Название | Цена | Рейтинг | Отзывов за месяц | ~Продаж | ~Выручка |
|----------|------|---------|------------------|---------|----------|
| Парфюм A | 5000₸ | 4.8 | 15 | 210 | 1,050,000₸ |
| Парфюм B | 3000₸ | 4.5 | 8  | 112 | 336,000₸   |

### JSON экспорт
```json
{
  "products": [
    {
      "name": "Lattafa Yara EDP 100ml",
      "price": 2598,
      "reviewsLastMonth": 15,
      "estimatedSales": 210,
      "estimatedRevenue": 545580,
      "rating": 4.8,
      "url": "https://kaspi.kz/shop/p/..."
    }
  ],
  "summary": {
    "totalProducts": 25,
    "totalEstimatedSales": 3420,
    "totalEstimatedRevenue": 12500000
  }
}
```

## 🏗 Статус проекта

- ✅ Архитектура и методология  
- ✅ Основной скрипт парсера
- ✅ Анти-детект решения
- ⏳ Отладка селекторов HTML (в процессе)
- ❌ Интеграция с Google Sheets
- ❌ Production запуск

## 🔒 Правовые аспекты

Проект предназначен для **исследовательских и аналитических целей**.
- Соблюдение robots.txt
- Уважение к серверным ресурсам  
- Паузы между запросами
- Использование только публичных данных

## 📞 Контакты

Разработано для анализа казахстанского e-commerce рынка.

---

**KP Project** © 2026 | Kazakhstan Marketplace Analytics