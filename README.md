# Obelisk One

Статический сайт obeliskone.app на HTML, CSS и JavaScript. Готовые файлы сайта находятся в `public/`, исходники макета в `design/`.

## Локальный запуск

Запустите локальный сервер из корня репозитория.

```sh
npx serve public
```

Откройте адрес из вывода команды. На localhost можно проверить service worker и офлайн-режим. Правила `_headers` и HTTP-статус страницы 404 проверяются на локальном сервере Cloudflare Pages.

```sh
npx wrangler pages dev public
```

## Публикация через Cloudflare Pages

1. Проверьте контактные данные на странице Impressum и во всех трёх версиях политики конфиденциальности. Сверьте сведения об обработке данных с настройками Cloudflare и электронной почты. [§ 5 DDG](https://www.gesetze-im-internet.de/ddg/__5.html), [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj), [Cloudflare DPA](https://www.cloudflare.com/cloudflare-customer-dpa/).
2. В **Workers & Pages** создайте проект **Pages** через **Import an existing Git repository**, выберите этот репозиторий и основную ветку `main`. Для **Framework preset** выберите **None**, для **Build output directory** укажите `public`. Оставьте **Build command** пустым. [Конфигурация сборки Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/build-configuration/).
3. После первого развёртывания откройте **Custom domains**, выберите **Set up a custom domain** и добавьте `obeliskone.app`. Используйте проект Pages в том же аккаунте Cloudflare, где находится DNS-зона домена. Cloudflare создаст DNS-запись. Дождитесь статуса **Active** и проверьте HTTPS. [Подключение домена к Pages](https://developers.cloudflare.com/pages/configuration/custom-domains/).
4. Проверьте, что Web Analytics и функции Cloudflare, которые вставляют скрипты или устанавливают cookies, отключены для сайта. Откройте `/`, `/en/`, `/de/` и ссылки на юридические страницы в их подвалах. Проверьте заголовки ответов и статус 404 у несуществующего адреса. [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/faq/), [настройка заголовков Pages](https://developers.cloudflare.com/pages/configuration/headers/).

## Обновление статики

Перед каждым коммитом запускайте команду из корня репозитория и включайте обновлённые файлы в коммит.

```sh
node scripts/stamp.mjs
```

Скрипт вычисляет `?v=` для CSS и JS по содержимому файлов, обновляет ссылки в HTML и списке `OFFLINE_FILES` и пересчитывает версию офлайн-кеша в `public/sw.js`. Для остальных файлов в `public/assets/` при изменении обновляйте URL вручную, поскольку браузер кеширует эти файлы на год.
