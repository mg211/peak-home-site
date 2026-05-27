import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const handleLogin = () => {
    const returnTo = encodeURIComponent(window.location.pathname);
    window.location.href = `/api/login?returnTo=${returnTo}`;
  };
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Audit & Lead Incubation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Admin-only console. Sign in with your authorized Replit account to continue.
          </p>
          <Button onClick={handleLogin} className="w-full" data-testid="button-login">
            Sign in with Replit
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
