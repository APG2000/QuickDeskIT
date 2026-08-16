import { useMemo, useState, useEffect } from "react"
import { useRouter } from "@tanstack/react-router"
import {
  Shield,
  Search,
  UserCog,
  Trash2,
  Users as UsersIcon,
  Link,
  Eye,
} from "lucide-react"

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
import type { UserRolesType } from "@/types/types"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

type Role = UserRolesType[keyof UserRolesType] | "QUICK_DESK_ADMIN"

type Worker = {
  id: string
  name: string
  email: string
  active: boolean
  role: string
}

type TableOrganizationManagementProps = {
  workers: Worker[]
  onChangeRole: (worker: Worker) => void
  onToggleActive?: (worker: Worker) => void
}

function getRoleBadge(role: string) {
  const base =
    "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium"

  if (role === USER_ROLES.ORG_ADMIN)
    return <span className={`${base} bg-purple-100 text-purple-700`}>Administrator</span>
  if (role === USER_ROLES.ORG_WORKER)
    return <span className={`${base} bg-blue-100 text-blue-700`}>Worker</span>
  if (role === USER_ROLES.USER)
    return <span className={`${base} bg-gray-100 text-gray-700`}>User</span>
  if (role === "QUICK_DESK_ADMIN")
    return <span className={`${base} bg-orange-100 text-orange-700`}>System Admin</span>

  return <span className={`${base} bg-gray-100 text-gray-700`}>{role}</span>
}

export function TableOrganizationManagement({
  workers,
  onChangeRole,
  
}: TableOrganizationManagementProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState("")
  const [roleFilter, setRoleFilter] = useState<Role | "">("")
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const navigate = useNavigate()
  const filteredWorkers = useMemo(() => {
    return workers.filter((w) => {
      const text = searchTerm.toLowerCase().trim()

      const matchesText =
        !text ||
        w.name.toLowerCase().includes(text) ||
        w.email.toLowerCase().includes(text)

      const matchesRole =
        !roleFilter || w.role === roleFilter

      return matchesText && matchesRole
    })
  }, [workers, searchTerm, roleFilter])

  useEffect(() => {
    setCurrentPage(1)
  }, [searchTerm, roleFilter, pageSize])

  const totalPages = Math.max(1, Math.ceil(filteredWorkers.length / pageSize))
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = startIndex + pageSize
  const paginatedWorkers = filteredWorkers.slice(startIndex, endIndex)

  return (
    <Card className="rounded-xl shadow-2xl p-6 w-full h-full">
      <CardHeader className="border-b border-gray-100">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CardTitle className="flex items-center gap-3 text-lg font-semibold text-gray-900">
            <div className="p-2 bg-purple-500 rounded-lg">
              <UsersIcon className="h-5 w-5 text-white" />
            </div>
            <div className="font-bold">Organization Users</div>
            <Badge className="ml-2 bg-purple-200 text-purple-800">
              {filteredWorkers.length}
            </Badge>
          </CardTitle>

          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            {/* Role filter */}
            <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 border border-gray-200">
              <Shield className="h-4 w-4 text-gray-500" />
              <Select
                value={roleFilter || "ALL"}
                onValueChange={(value) =>
                  setRoleFilter(value === "ALL" ? "" : (value as Role))
                }
              >
                <SelectTrigger className="w-[150px] border-0 focus:ring-0">
                  <SelectValue placeholder="All profiles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Roles</SelectItem>
                  <SelectItem value={USER_ROLES.ORG_ADMIN}>Administrators</SelectItem>
                  <SelectItem value={USER_ROLES.ORG_WORKER}>Workers</SelectItem>
                  <SelectItem value={USER_ROLES.USER}>Users</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                className="pl-10 md:w-[260px]"
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {paginatedWorkers.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            No users found
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {paginatedWorkers.map((worker) => (
                  <TableRow key={worker.id} className=" cursor-pointer transition-color hover:bg-orange-200"
                   onClick={() =>
                          router.navigate({
                            to: "/admin/users/$userId",
                            params: { userId: worker.id },
                          })
                        }
                  
                  >
                    <TableCell className="font-medium ">
                      <button
                        type="button"
                        onClick={() =>
                          router.navigate({
                            to: "/admin/users/$userId",
                            params: { userId: worker.id },
                          })
                        }
                      className="text-left  font-bold  text-sm text-foreground cursor-pointer hover:text-blue-600 hover:text-xl transition-colors "
                      >
                        {worker.name}
                      </button>
                    </TableCell>
                    <TableCell>{worker.email}</TableCell>
                    <TableCell>{getRoleBadge(worker.role)}</TableCell>
                    <TableCell>
                      {worker.active ? "Active" : "Inactive"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-end justify-end gap-2">

                    <TooltipProvider>
                      <Tooltip delayDuration={400} disableHoverableContent>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`View details for ${worker.name}`}
                            className="h-8 px-2 bg-foreground text-white hover:text-blue-700 hover:scale-120 cursor-pointer"
                            onClick={e => {
                              e.stopPropagation();
                              navigate({
                                to: "/admin/users/$userId",
                                params: { userId: worker.id },
                              })
                            }}
                          >
                            <Eye className="h-4 w-4 " />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">View User Profile</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>

                    <TooltipProvider>
                      <Tooltip delayDuration={400} disableHoverableContent>
                        <TooltipTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 bg-foreground text-white hover:text-purple-700 hover:scale-120 cursor-pointer"
                            aria-label={`Change role for ${worker.name}`}
                            onClick={e => {
                              e.stopPropagation();
                              onChangeRole(worker);
                            }}
                          >
                            <UserCog className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="bottom">Change User Role</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                        
                        {/* <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onToggleActive(worker)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>  por enquanto essa funcionalidade esta desativada */}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

         
          </>
        )}
      </CardContent>
      <CardFooter className="border-t border-gray-100  px-6 py-4 flex items-center justify-between mt-auto ">
           {/* Pagination */}
              <span className="text-sm text-gray-600">
                Page {currentPage} / {totalPages}
              </span>

              <div className="flex items-center gap-2">
                <Select
                  value={String(pageSize)}
                  onValueChange={(v) => setPageSize(Number(v))}
                >
                  <SelectTrigger className="w-[100px]">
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
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
      </CardFooter>
    </Card>
  )
}
