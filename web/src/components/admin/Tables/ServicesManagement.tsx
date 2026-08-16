import { useMemo, useState, useEffect } from "react"
import { Search, Trash2, Wrench } from "lucide-react"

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
import type { Service as ApiService } from "@/types/types"

/* -------------------------------------------------------------------------- */
/*                                    Types                                   */
/* -------------------------------------------------------------------------- */

export type Service = ApiService

/* -------------------------------------------------------------------------- */
/*                                   Props                                    */
/* -------------------------------------------------------------------------- */

type Props = {
  services: Service[]
  onEdit: (service: Service) => void
  onDelete: (service: Service) => void
}

/* -------------------------------------------------------------------------- */
/*                                  Component                                 */
/* -------------------------------------------------------------------------- */

export function TableServicesManagement({ services, onEdit, onDelete }: Props) {
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim()

    return services.filter((s) => {
      const matchesText =
        !term ||
        s.name.toLowerCase().includes(term) ||
        (s.description ?? "").toLowerCase().includes(term)

      return matchesText
    })
  }, [services, search])

  useEffect(() => {
    setPage(1)
  }, [search, pageSize])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const start = (page - 1) * pageSize
  const end = start + pageSize
  const pageItems = filtered.slice(start, end)

  return (
    <Card className="rounded-xl border border-gray-200 bg-white shadow-sm p-6 w-full h-full">
      <CardHeader className="border-b">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <CardTitle className="flex items-center gap-3 text-lg font-semibold">
            <div className="rounded-lg bg-indigo-500 p-2">
              <Wrench className="h-5 w-5 text-white" />
            </div>
            Organization Services
            <Badge className="ml-2 bg-indigo-200 text-indigo-800">
              {filtered.length}
            </Badge>
          </CardTitle>

          <div className="flex flex-col gap-2 md:flex-row md:items-center">

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                className="pl-10 md:w-[260px]"
                placeholder="Search services..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {pageItems.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            No services found
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50">
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {pageItems.map((service) => (
                  <TableRow key={service.id}     className="hover:bg-orange-200">
                    <TableCell className="font-bold text-sm">
                      {service.name}
                    </TableCell>
                    <TableCell className="max-w-[320px] truncate">
                      {service.description ?? "No description"}
                    </TableCell>
                    <TableCell className="text-right">

                      <div className="flex justify-end gap-2">

                     
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onEdit(service)}
                        className="cursor-pointer"
                      >
                        Edit
                      </Button>
                      <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => onDelete(service)}
                            title="Delete service"
                            className="cursor-pointer"

                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                      </Button>

                       </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>


          </>
        )}
      </CardContent>
      <CardFooter className="flex items-center justify-between border-t px-6 mt-auto">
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
