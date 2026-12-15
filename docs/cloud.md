# Вход через Google и сохранение персонажей

Лист использует проект Supabase Path to Glory Campaign Ledger (`varkdceqhysftvqkcohw`). В [клиенте](../src/cloud.ts) указаны URL и публичный ключ из `dist/config.js` Ledger. Секрет Google и ключ `service_role` в браузере не нужны.

Для обеих редакций используется одна таблица. Листы 4e содержат блок `sheet.fourth`. Клиент показывает персонажей выбранной редакции. Если миграция уже применена для 2e, повторять её для 4e не нужно.

## Разовая настройка

1. В [SQL Editor проекта](https://supabase.com/dashboard/project/varkdceqhysftvqkcohw/sql/new) один раз выполните [миграцию WFRP](../supabase/migrations/20261215000000_wfrp_characters.sql) целиком. Она добавляет таблицу `public.wfrp_characters`, политику доступа, функцию и триггер смены версии. Таблицы кампаний Ledger остаются без изменений.
2. Откройте [Authentication → URL Configuration](https://supabase.com/dashboard/project/varkdceqhysftvqkcohw/auth/url-configuration) и дополните список **Redirect URLs**. Сохраните действующие адреса Ledger и его **Site URL**. Вносите только адреса, которые используете. [Инструкция Supabase](https://supabase.com/docs/guides/auth/redirect-urls)

   | Где запущен лист | Адрес для возврата после входа |
   |---|---|
   | Локальная разработка (`npm run dev`) | `http://localhost:5173/` |
   | Предпросмотр сборки (`npm run preview`) | `http://localhost:4173/` |
   | Возможная публикация на GitHub Pages | `https://prizrakmihhail.github.io/wfrp-charlist/` при публикации именно по этому адресу |

3. Проверьте, что [провайдер Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) включён в существующем проекте. Если вход в Ledger уже работает, действующая настройка Google подходит. Возврат из Google по-прежнему обрабатывает Supabase.

## Проверка

Запустите `npm test -- tests/cloud-sql.test.ts`. Тесты применяют миграцию к PostgreSQL в памяти через PGlite. Они проверяют доступ двух игроков, запрет анонимного доступа, удаление учётной записи, ограничения JSON и защиту от одновременных изменений. Рабочая база и Google в этих тестах не участвуют.

Для проверки после настройки откройте лист на разрешённом адресе, войдите через Google и создайте пробного персонажа. В отдельном профиле браузера войдите с той же учётной записью и проверьте, что лист загрузился. В другой учётной записи он должен отсутствовать. Если после входа открывается Ledger, проверьте точное совпадение адреса с **Redirect URLs**, включая протокол, порт, путь и завершающую косую черту.

## Устройство хранения

- Игроки используют общую с Ledger учётную запись Supabase. Для листа предусмотрены [вход PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow), отдельный ключ сессии `wfrp-2e.auth` и [выход из текущей сессии](https://supabase.com/docs/reference/javascript/auth-signout).
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) разрешает чтение и изменение только владельцу. Ключ строки состоит из `owner_id` и `id`. Данные листа лежат в `sheet` в формате JSONB. Файлы персонажей ограничены 1 МиБ, база допускает 2 МиБ с учётом особенностей записи JSONB.
- Сервер присваивает новую `revision` при каждом изменении. При несовпадении версии клиент отклоняет сохранение или удаление. Если лист менялся на двух устройствах, экспортируйте местные правки в JSON до перезагрузки. При импорте приложение создаст отдельного персонажа.
