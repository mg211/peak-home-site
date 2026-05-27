import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import PageMeta from "@/components/PageMeta";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
      <PageMeta
        title="Page Not Found | Rapid Response HVAC & Electrical"
        description="The page you're looking for doesn't exist. Visit our homepage or contact Rapid Response HVAC & Electrical at (404) 580-3535."
        noindex
      />
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-gray-900">404 Page Not Found</h1>
          </div>

          <p className="mt-4 text-sm text-gray-600">
            Did you forget to add the page to the router?
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
