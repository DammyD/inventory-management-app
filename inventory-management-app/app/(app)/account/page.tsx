import { Suspense } from "react";
import { connection } from "next/server";
import { isAdmin, requireUser } from "@/lib/session";
import { ChangePasswordForm } from "@/components/change-password-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AccountPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <AccountContent />
    </Suspense>
  );
}

async function AccountContent() {
  await connection();
  const session = await requireUser();
  const admin = await isAdmin(session.user.id);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Account</h1>

      <Card>
        <CardHeader>
          <CardTitle>Your details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>{session.user.name}</p>
          <p className="text-muted-foreground">{session.user.email}</p>
          <Badge variant={admin ? "default" : "secondary"}>{admin ? "Admin" : "Staff"}</Badge>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </div>
  );
}