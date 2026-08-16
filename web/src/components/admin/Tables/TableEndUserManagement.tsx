import { useMemo, useState, useEffect } from "react"
import { Users, Search, UserCog, Trash2, Eye } from "lucide-react"
import { useRouter } from "@tanstack/react-router"

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useNavigate } from "@tanstack/react-router"
import { USER_ROLES } from "@/consts/userRolesConsts"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
export type EndUser = {
  id: string
  name: string
  email: string
  active: boolean
  role: string
}

type Props = {
  users: EndUser[]
  onChangeRole: (user: EndUser) => void
}

export function TableEndUserManagement({
  users,
  onChangeRole,
}: Props) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim()
    return users.filter(
      (u) =>
        u.role === USER_ROLES.USER &&
        (!term ||
          u.name.toLowerCase().includes(term) ||
          u.email.toLowerCase().includes(term)),
    )
  }, [users, search])

  useEffect(() => {
    setPage(1)
  }, [search, pageSize])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const start = (page - 1) * pageSize
  const end = start + pageSize
  const pageItems = filtered.slice(start, end)
  const navigate = useNavigate()
  return (
    <Card className="rounded-xl border border-gray-200 bg-white shadow-sm  p-6 w-full h-full">
      <CardHeader className="border-b">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CardTitle className="flex items-center gap-3 text-lg font-semibold">
            <div className="rounded-lg bg-green-500 p-2">
              <Users className="h-5 w-5 text-white" />
            </div>
            <div className="font-bold">Organization End Users</div>
            <Badge className="ml-2 bg-green-200 text-green-800">
              {filtered.length}
            </Badge>
          </CardTitle>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              className="pl-10 md:w-[260px]"
              placeholder="Search end users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {pageItems.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            No end users found
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {pageItems.map((user) => (
                  <TableRow key={user.id} className=" hover:bg-orange-200 cursor-pointer "
                  onClick={
                            ()=>{
                              navigate({
                                to: "/admin/users/$userId",
                                params: { userId: user.id },
                              })
                            }
                          }
                  >
                    <TableCell className="font-medium">
                      <button
                        type="button"
                        onClick={() =>
                          router.navigate({
                            to: "/admin/users/$userId",
                            params: { userId: user.id },
                          })
                        }
                      className="text-left  font-bold  text-sm text-foreground cursor-pointer hover:text-blue-600 hover:text-xl transition-colors "

                      >
                        {user.name}
                      </button>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>
                      {user.active ? (
                        <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
                          Active
                        </span>
                      ) : (
                        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                          Inactive
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                      <TooltipProvider>
                        <Tooltip delayDuration={400} disableHoverableContent>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              aria-label={`View details for ${user.name}`}
                              variant="ghost"
                              className="h-8 px-2 bg-foreground text-white hover:text-blue-700 hover:scale-120 cursor-pointer"
                              onClick={e => {
                                e.stopPropagation();
                                navigate({
                                  to: "/admin/users/$userId",
                                  params: { userId: user.id },
                                })
                              }}
                            >
                              <Eye className="h-4 w-4 " />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">View User Profile</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>

                      {/* Change Role Button */}
                      <TooltipProvider>
                        <Tooltip delayDuration={400} disableHoverableContent>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 px-2 bg-foreground text-white hover:text-purple-700 hover:scale-120 cursor-pointer"
                              onClick={e => {
                                e.stopPropagation();
                                onChangeRole(user);
                              }}
                              aria-label={`Change role for ${user.name}`}
                            >
                              <UserCog className="h-4 w-4 cursor" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="bottom">Change User Role</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                        {/* <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onToggleActive(user)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button> por enquanto esssa funcionalidade esta desativada */}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>


          </>
        )}
      </CardContent>
      <CardFooter className="border-t border-gray-100 px-6 py-4 flex items-center justify-between mt-auto ">
              <span className="text-sm text-gray-600">
                Page {page} / {totalPages}
              </span>

              <div className="flex items-center gap-2">
                <Select
                  value={String(pageSize)}
                  onValueChange={(v) => setPageSize(Number(v))}
                >
                  <SelectTrigger className="w-[110px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5 / page</SelectItem>
                    <SelectItem value="10">10 / page</SelectItem>
                    <SelectItem value="20">20 / page</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
      </CardFooter>
    </Card>
  )
}
