// app/routes.ts
import { type RouteConfig, route, index, layout } from "@react-router/dev/routes";

export default [
  // Ekran konfiguracji wstępnej bazy danych
  index("routes/setup.tsx"), 

  // Ekran wyboru ról (Twoje menu z kafelkami)
  route("select-role", "routes/select-role.tsx"),

  // Layout i panele administracyjne kierownika zawodów
  layout("layouts/AdminLayout.tsx", [
    route("admin/create", "routes/admin/create.tsx"),
    route("admin/athletes", "routes/admin/athletes.tsx"),
    route("admin/groups", "routes/admin/groups.tsx"),
    route("admin/results", "routes/admin/results.tsx"),
  ]),

  // Moduł ważenia zawodników
  route("weigh-in", "routes/weigh-in/_index.tsx"),
  route("weigh-in/:id", "routes/weigh-in/id.tsx"),
  
  // Moduły sędziowskie (scalone do jednej trasy dynamicznej, usuwa konflikt 404)
  route("judges/:id", "routes/judges/control.tsx"),

  // Ekrany czasu (Rozdzielenie na czysty wyświetlacz i panel sterowania)
  route("timekeeper", "routes/timekeeper.tsx"),       // Czysty zegar dla zawodników/widowni
  route("timer-control", "routes/timer-control.tsx"), // Panel sędziego czasowego (owlcms style)
  
  // Pozostałe ekrany funkcyjne i ekrany systemowe
  route("marshal", "routes/marshal.tsx"),
  route("platform", "routes/platform.tsx"),
  route("warmup", "routes/warmup.tsx"),
  route("audience", "routes/audience.tsx"),
] satisfies RouteConfig;