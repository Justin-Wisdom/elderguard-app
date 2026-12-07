import { FormEvent, useState } from "react";
import { Leaf, LockKeyhole, UserRound } from "lucide-react";
import { loginAdmin } from "../services/backendApi";
import type { AuthSession, SystemHealth } from "../types/admin";
import { Button, cn } from "../components/ui";

interface LoginPageProps {
  onLogin: (session: AuthSession) => void;
  systemHealth: SystemHealth;
}

const inputShellClass =
  "flex min-h-[50px] items-center gap-2.5 rounded-[0.95rem] border border-[#dce9e2] bg-[#fbfdfc] px-3.5 text-muted-foreground transition focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10";

function Field({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-2 text-[12px] font-extrabold text-foreground">
      {label}
      {children}
    </label>
  );
}

export function LoginPage({ onLogin, systemHealth }: LoginPageProps) {
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const session = await loginAdmin({
        username: username.trim(),
        password: password.trim()
      });
      onLogin(session);
    } catch (loginError) {
      console.error("Login failed", loginError);
      setError("登录失败，请检查账号密码或确认后端服务正在运行。");
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = () => {
    setUsername("admin");
    setPassword("admin123");
    setError(null);
  };

  const isOnline = systemHealth.status === "online";
  const isChecking = systemHealth.status === "checking";
  const statusText = isOnline ? "Online" : isChecking ? "Checking" : "Offline";

  return (
    <main className="grid min-h-screen grid-cols-[minmax(760px,1.55fr)_minmax(390px,0.72fr)] overflow-hidden bg-[linear-gradient(115deg,#f8fcfa_0%,#f3faf6_58%,#eef8f2_100%)] max-[980px]:grid-cols-1 max-[980px]:overflow-auto">
      <section className="min-h-screen p-3 pr-0 max-[980px]:min-h-[44vh] max-[980px]:p-3.5 max-[980px]:pb-0">
        <div
          aria-hidden="true"
          className="h-full min-h-full rounded-[2.125rem] bg-cover bg-center bg-no-repeat shadow-[inset_0_0_0_1px_rgba(255,255,255,0.66),0_34px_96px_rgba(16,38,27,0.18)] max-[980px]:min-h-[44vh]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 24% 18%, rgba(34, 182, 107, 0.2), transparent 24%), radial-gradient(circle at 78% 68%, rgba(20, 152, 88, 0.16), transparent 26%), linear-gradient(135deg, #0f2f53 0%, #16496b 48%, #176370 100%)"
          }}
        />
      </section>

      <section className="relative grid min-h-screen items-center justify-items-end px-[50px] py-14 pl-[18px] max-[980px]:min-h-0 max-[980px]:justify-items-center max-[980px]:px-5 max-[980px]:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(248,252,250,0.02),rgba(244,250,247,0.62)_38%,rgba(238,248,242,0.78))]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[9%] top-[12%] h-72 w-72 rounded-full bg-primary-bright/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[8%] right-[3%] h-64 w-64 rounded-full bg-primary/10 blur-3xl"
        />

        <form
          className="relative z-10 w-full max-w-[430px] animate-slide-in-up rounded-[1.875rem] border border-[#dce9e2]/90 bg-[radial-gradient(circle_at_24%_0%,rgba(34,182,107,0.07),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.94),rgba(251,254,252,0.9))] p-9 shadow-[0_26px_76px_rgba(16,38,27,0.14)] backdrop-blur-[18px]"
          onSubmit={handleSubmit}
        >
          <div className="flex items-center gap-3">
            <div className="grid h-[50px] w-[50px] place-items-center rounded-[1.05rem] bg-gradient-to-br from-primary to-primary-bright text-primary-foreground shadow-[0_16px_34px_rgba(20,152,88,0.28)]">
              <Leaf className="h-[23px] w-[23px]" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[21px] font-black leading-none text-foreground">银龄守望</h1>
              <p className="mt-1 text-[12px] font-extrabold text-primary">Admin</p>
            </div>
          </div>

          <h2 className="mt-12 text-[44px] font-black leading-[1.04] text-foreground">欢迎回来</h2>

          <div className="mt-8 grid gap-4">
            <Field label="账号">
              <span className={inputShellClass}>
                <UserRound className="h-[17px] w-[17px] shrink-0" strokeWidth={2.1} />
                <input
                  className="w-full min-w-0 bg-transparent text-[13px] font-semibold text-foreground outline-none"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="请输入管理员账号"
                  autoComplete="username"
                />
              </span>
            </Field>

            <Field label="密码">
              <span className={inputShellClass}>
                <LockKeyhole className="h-[17px] w-[17px] shrink-0" strokeWidth={2.1} />
                <input
                  className="w-full min-w-0 bg-transparent text-[13px] font-semibold text-foreground outline-none"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="请输入密码"
                  type="password"
                  autoComplete="current-password"
                />
              </span>
            </Field>

            {error ? <p className="text-[12px] font-semibold text-destructive">{error}</p> : null}

            <Button
              type="submit"
              className="mt-1 h-[50px] w-full rounded-[0.95rem] text-[15px] font-black shadow-[0_16px_34px_rgba(20,152,88,0.28)]"
              disabled={loading}
            >
              {loading ? "登录中..." : "登录"}
            </Button>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <button
              type="button"
              className="text-[12px] font-extrabold text-primary transition hover:text-primary-bright"
              onClick={fillDemoAccount}
            >
              填入演示账号
            </button>
            <button
              type="button"
              className="text-[12px] font-extrabold text-primary transition hover:text-primary-bright"
            >
              忘记密码
            </button>
          </div>

          <span
            className={cn(
              "mt-7 inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[12px] font-extrabold",
              isOnline
                ? "border-primary/20 bg-primary-soft text-primary"
                : isChecking
                  ? "border-border bg-secondary text-muted-foreground"
                  : "border-destructive/20 bg-red-50 text-destructive"
            )}
          >
            <span
              className={cn(
                "h-[7px] w-[7px] rounded-full",
                isOnline
                  ? "bg-primary shadow-[0_0_0_4px_rgba(20,152,88,0.14)]"
                  : isChecking
                    ? "bg-muted-foreground"
                    : "bg-destructive"
              )}
            />
            {statusText}
          </span>
        </form>
      </section>
    </main>
  );
}
