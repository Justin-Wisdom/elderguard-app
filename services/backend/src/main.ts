import { appConfig } from "./app.config";
import { createHttpApp, json, type RouteDefinition } from "./common/http";
import { memoryStore } from "./common/memory-store";
import { createAlertsRoutes } from "./modules/alerts/alerts.controller";
import { AlertsService } from "./modules/alerts/alerts.service";
import { createAuthRoutes } from "./modules/auth/auth.controller";
import { AuthService } from "./modules/auth/auth.service";
import { createConfirmRoutes } from "./modules/confirm/confirm.controller";
import { ConfirmService } from "./modules/confirm/confirm.service";
import { createContactsRoutes } from "./modules/contacts/contacts.controller";
import { ContactsService } from "./modules/contacts/contacts.service";
import { createDevicesRoutes } from "./modules/devices/devices.controller";
import { DevicesService } from "./modules/devices/devices.service";
import { createEldersRoutes } from "./modules/elders/elders.controller";
import { EldersService } from "./modules/elders/elders.service";
import { createCompatRoutes } from "./modules/compat/compat.controller";
import { LlmProfileStore } from "./common/llm-profiles";
import { createLlmRoutes } from "./modules/llm/llm.controller";
import { createRiskRoutes } from "./modules/risk/risk.controller";
import { RiskService } from "./modules/risk/risk.service";
import { createRiskProfileRoutes } from "./modules/risk/risk-profile.controller";
import { RiskProfileService } from "./modules/risk/risk-profile.service";
import { createRulesRoutes } from "./modules/rules/rules.controller";
import { RulesService } from "./modules/rules/rules.service";
import { createPsychologyRoutes } from "./modules/psychology/psychology.controller";
import { PsychologyService } from "./modules/psychology/psychology.service";
import { createScamRoutes } from "./modules/scam/scam.controller";
import { ScamService } from "./modules/scam/scam.service";
import { ScamEventLogger } from "./modules/scam/event-logger";
import { createScamEventRoutes } from "./routes/scam-events";
import { createTelemetryRoutes } from "./modules/telemetry/telemetry.controller";
import { TelemetryService } from "./modules/telemetry/telemetry.service";
import { createEzvizRoutes } from "./integrations/ezviz/ezviz.controller";
import { EzvizService } from "./integrations/ezviz/ezviz.service";
import { createFallRoutes } from "./integrations/fall/fall.controller";
import { FallIntegrationService } from "./integrations/fall/fall.service";
import { DatabaseStore } from "./database/database";
import { createFaceSecurityRoutes } from "./integrations/face-security/face-security.controller";
import { FaceSecurityService } from "./integrations/face-security/face-security.service";
import { createFamilyFacesRoutes } from "./modules/family/family-faces.controller";
import { FamilyFacesService, HttpVisionFaceClient } from "./modules/family/family-faces.service";
import { createPrivacyKeyRoutes } from "./modules/privacy/privacy-keys.controller";
import { PrivacyKeysService } from "./modules/privacy/privacy-keys.service";
import { createHomeSafetyReportRoutes } from "./modules/reports/home-safety-report.controller";
import { HomeSafetyReportService } from "./modules/reports/home-safety-report.service";
import { timingSafeEqual } from "node:crypto";

const alertsService = new AlertsService();
const authService = new AuthService(
  appConfig.jwtSecret,
  appConfig.accessTokenTtlSeconds,
  appConfig.refreshTokenTtlDays
);
const devicesService = new DevicesService();
const eldersService = new EldersService();
const confirmService = new ConfirmService();
const contactsService = new ContactsService();
const llmProfileStore = new LlmProfileStore();
const rulesService = new RulesService();
const databaseStore = new DatabaseStore(appConfig.databaseUrl);
const riskService = new RiskService(alertsService);
const psychologyService = new PsychologyService(riskService, databaseStore);
const telemetryService = new TelemetryService(riskService, databaseStore);
const ezvizService = new EzvizService(riskService);
const fallIntegrationService = new FallIntegrationService(telemetryService, databaseStore, riskService);
const faceSecurityService = new FaceSecurityService();
const familyFacesService = new FamilyFacesService(new HttpVisionFaceClient(appConfig.strangerVisionServiceBaseUrl));
const riskProfileService = new RiskProfileService(llmProfileStore);
const scamEventLogger = new ScamEventLogger();
const scamService = new ScamService(riskService, llmProfileStore, confirmService, databaseStore);
const privacyKeysService = new PrivacyKeysService();
const homeSafetyReportService = new HomeSafetyReportService(
  riskService,
  llmProfileStore,
  () => databaseStore.persist(),
  databaseStore
);

const moduleRoutes: RouteDefinition[] = [
  ...createAuthRoutes(authService),
  ...createEldersRoutes(eldersService),
  ...createDevicesRoutes(devicesService),
  ...createAlertsRoutes(alertsService),
  ...createRiskRoutes(riskService),
  ...createRulesRoutes(rulesService),
  ...createPsychologyRoutes(psychologyService),
  ...createTelemetryRoutes(telemetryService),
  ...createEzvizRoutes(ezvizService),
  ...createFallRoutes(fallIntegrationService, llmProfileStore),
  ...createFaceSecurityRoutes(faceSecurityService),
  ...createFamilyFacesRoutes(familyFacesService),
  ...createScamEventRoutes(scamEventLogger, alertsService),
  ...createScamRoutes(scamService),
  ...createPrivacyKeyRoutes(privacyKeysService, fallIntegrationService),
  ...createHomeSafetyReportRoutes(homeSafetyReportService),
  ...createLlmRoutes(llmProfileStore),
  ...createConfirmRoutes(confirmService),
  ...createContactsRoutes(contactsService),
  ...createRiskProfileRoutes(riskProfileService),
  ...createCompatRoutes({
    alertsService,
    authService,
    devicesService,
    eldersService,
    ezvizService,
    riskService,
    rulesService,
    telemetryService,
    psychologyService
  })
].map((route) => ({ ...route, access: route.access ?? defaultRouteAccess(route.path) }));

function defaultRouteAccess(path: string): "authenticated" | "admin" {
  const adminPrefixes = ["/elders", "/devices", "/rules", "/llm", "/risk/dashboard", "/risk/elders", "/risk/policy", "/ezviz"];
  return adminPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)) ? "admin" : "authenticated";
}

const systemRoutes: RouteDefinition[] = [
  {
    method: "GET",
    path: "/",
    access: "public",
    description: "Backend route index",
    handler: async () =>
      json({
        appName: appConfig.appName,
        version: appConfig.version,
        modules: appConfig.modules,
        routeCount: moduleRoutes.length,
        routes: moduleRoutes.map((route) => ({
          method: route.method,
          path: route.path,
          description: route.description
        }))
      })
  },
  {
    method: "GET",
    path: "/health",
    access: "public",
    description: "Health check",
    handler: async () =>
      json({
        status: "ok",
        time: new Date().toISOString(),
        modules: appConfig.modules,
        dataSnapshot: {
          elders: memoryStore.snapshot().elders.length,
          devices: memoryStore.snapshot().devices.length,
          alerts: memoryStore.snapshot().alerts.length
        },
        database: await databaseStore.check()
      })
  }
];

const server = createHttpApp({
  corsOrigin: appConfig.corsOrigin,
  routes: [...systemRoutes, ...moduleRoutes],
  authenticate: (req) => authService.authenticateBearer(req.headers.authorization),
  authenticateDevice: (req) => isValidDeviceToken(req.headers["x-elder-device-token"]),
  onMutationCompleted: () => databaseStore.persist()
});

function isValidDeviceToken(header: string | string[] | undefined) {
  const configured = appConfig.deviceIngestToken;
  const presented = Array.isArray(header) ? header[0] : header;
  if (!configured || !presented) return false;
  const expected = Buffer.from(configured, "utf8");
  const actual = Buffer.from(presented, "utf8");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

async function bootstrap() {
  validateProductionSecurityConfiguration();
  await databaseStore.initialize();
  familyFacesService.syncFromVision().then(() => databaseStore.persist()).catch(() => undefined);
  const repairedStrangerAlerts = alertsService.ensureStrangerAlerts(scamEventLogger.getAllEvents());
  if (repairedStrangerAlerts.length > 0) {
    await databaseStore.persist();
    console.log(`[ElderGuard Backend] repaired ${repairedStrangerAlerts.length} stranger alerts`);
  }
  server.listen(appConfig.port, appConfig.host, () => {
    console.log(
      `[${appConfig.appName}] listening on http://${appConfig.host}:${appConfig.port} with ${moduleRoutes.length} business routes (${databaseStore.status().mode})`
    );
  });
}

function validateProductionSecurityConfiguration() {
  if (process.env.NODE_ENV !== "production") return;
  if (!appConfig.jwtSecret.trim()) {
    throw new Error("JWT_SECRET must be set to a strong unique value in production");
  }
  if (appConfig.corsOrigin === "*") {
    throw new Error("CORS_ORIGIN must be restricted to the deployed management origin in production");
  }
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await databaseStore.persist();
    await databaseStore.close();
    server.close();
  });
}

bootstrap().catch((error) => {
  console.error("[ElderGuard Backend] startup failed", error);
  process.exitCode = 1;
});
