import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { CreateUserForm } from "@/components/create-user-form";
import { UserActions } from "@/components/user-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function UsersPage() {
  return (
    <Suspense fallback={<p>Loading users...</p>}>
      <UsersContent />
    </Suspense>
  );
}

async function UsersContent() {
  await connection();
  const session = await requireAdmin();

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      banned: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Users</h1>

      <Card>
        <CardHeader>
          <CardTitle>Create an account</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateUserForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All accounts</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const admin = u.role?.split(",").includes("admin") ?? false;
                const banned = Boolean(u.banned);
                return (
                  <TableRow key={u.id}>
                    <TableCell>{u.name}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>
                      <Badge variant={admin ? "default" : "secondary"}>
                        {admin ? "Admin" : "Staff"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={banned ? "destructive" : "secondary"}>
                        {banned ? "Deactivated" : "Active"}
                      </Badge>
                    </TableCell>
                    <TableCell>{u.createdAt.toLocaleDateString("en-NG")}</TableCell>
                    <TableCell>
                      <UserActions
                        userId={u.id}
                        banned={banned}
                        isSelf={u.id === session.user.id}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}