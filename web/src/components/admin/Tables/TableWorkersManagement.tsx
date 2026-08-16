// import { useMemo, useState, useEffect } from "react"
// import { useRouter } from "@tanstack/react-router"
// import { Briefcase, Search, UserCog, Trash2, Eye } from "lucide-react"

// import {
//   Card,
//   CardContent,
//   CardHeader,
//   CardTitle,
// } from "@/components/ui/card"
// import { Button } from "@/components/ui/button"
// import { Input } from "@/components/ui/input"
// import { Badge } from "@/components/ui/badge"
// import {
//   Select,
//   SelectContent,
//   SelectItem,
//   SelectTrigger,
//   SelectValue,
// } from "@/components/ui/select"
// import {
//   Table,
//   TableBody,
//   TableCell,
//   TableHead,
//   TableHeader,
//   TableRow,
// } from "@/components/ui/table"
// import { useNavigate } from "@tanstack/react-router"
// import { USER_ROLES } from "@/consts/userRolesConsts"
// export type Worker = {
//   id: string
//   name: string
//   email: string
//   active: boolean
//   role: string
// }

// type Props = {
//   workers: Worker[]
//   onChangeRole: (worker: Worker) => void
// }

// export function TableWorkersManagement({
//   workers,
//   onChangeRole,
// }: Props) {
//   const router = useRouter()
//   const [search, setSearch] = useState("")
//   const [page, setPage] = useState(1)
//   const [pageSize, setPageSize] = useState(10)

//   const filtered = useMemo(() => {
//     const term = search.toLowerCase().trim()
//     return workers.filter(
//       (w) =>
//         w.role === USER_ROLES.ORG_WORKER &&
//         (!term ||
//           w.name.toLowerCase().includes(term) ||
//           w.email.toLowerCase().includes(term)),
//     )
//   }, [workers, search])

//   useEffect(() => {
//     setPage(1)
//   }, [search, pageSize])

//   const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
//   const start = (page - 1) * pageSize
//   const end = start + pageSize
//   const pageItems = filtered.slice(start, end)
//   const navigate = useNavigate()
//   return (
//     <Card className="rounded-xl border border-gray-200 bg-white shadow-sm p-6">
//       <CardHeader className="border-b">
//         <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
//           <CardTitle className="flex items-center gap-3 text-lg font-semibold">
//             <div className="rounded-lg bg-blue-500 p-2">
//               <Briefcase className="h-5 w-5 text-white" />
//             </div>
//             <div className="font-bold">Organization Technicians</div>
//             <Badge className="ml-2 bg-blue-200 text-blue-800">
//               {filtered.length}
//             </Badge>
//           </CardTitle>

//           <div className="relative">
//             <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-400" />
//             <Input
//               className="pl-10 md:w-[260px]"
//               placeholder="Search technicians..."
//               value={search}
//               onChange={(e) => setSearch(e.target.value)}
//             />
//           </div>
//         </div>
//       </CardHeader>

//       <CardContent className="p-0">
//         {pageItems.length === 0 ? (
//           <div className="py-16 text-center text-gray-500">
//             No workers found
//           </div>
//         ) : (
//           <>
//             <Table>
//               <TableHeader>
//                 <TableRow className="bg-gray-50">
//                   <TableHead>Name</TableHead>
//                   <TableHead>Email</TableHead>
//                   <TableHead>Status</TableHead>
//                   <TableHead className="text-right">Actions</TableHead>
//                 </TableRow>
//               </TableHeader>
//               <TableBody>
//                 {pageItems.map((worker) => (
//                   <TableRow key={worker.id}>
//                     <TableCell className="font-medium">
//                       <button
//                         type="button"
//                         aria-label={`View details for ${worker.name}`}
//                         onClick={() =>
//                           router.navigate({
//                             to: "/admin/users/$userId",
//                             params: { userId: worker.id },
//                           })

//                         }
//                         className="text-left text-gray-900 cursor-pointer hover:underline hover:text-orange-600 transition-colors"
//                       >
//                         {worker.name}
//                       </button>
//                     </TableCell>
//                     <TableCell>{worker.email}</TableCell>
//                     <TableCell>
//                       {worker.active ? (
//                         <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700">
//                           Active
//                         </span>
//                       ) : (
//                         <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
//                           Inactive
//                         </span>
//                       )}
//                     </TableCell>
//                     <TableCell className="text-right">
//                       <div className="flex justify-end gap-1">


//                          <Button size="sm" aria-label={`View details for ${worker.name}`} variant="ghost" className="hover:text-orange-300 hover:scale-150 cursor-pointer" 
//                           onClick={
//                             ()=>{
//                               navigate({
//                                 to: "/admin/users/$userId",
//                                 params: { userId: worker.id },
//                               })
//                             }
//                           }
//                           >
//                             <Eye className="h-4 w-4 " />
                          
//                         </Button>
//                         <Button
//                           size="sm"
//                           variant="ghost"
//                           className="hover:text-orange-300 hover:scale-150 cursor-pointer" 
//                           onClick={() => onChangeRole(worker)}
//                           aria-label={`Change role for ${worker.name}`}
//                         >
//                           <UserCog className="h-4 w-4" />
//                         </Button>
//                           {/* <Button
//                             size="sm"
//                             variant="ghost"
//                             onClick={() => onToggleActive(worker)}
//                           >
//                             <Trash2 className="h-4 w-4" />
//                           </Button> por enquanto essa funcionalidade esta desativada */}
//                       </div>
//                     </TableCell>
//                   </TableRow>
//                 ))}
//               </TableBody>
//             </Table>

//             <div className="flex items-center justify-between border-t px-6 py-4">
//               <span className="text-sm text-gray-600">
//                 Page {page} / {totalPages}
//               </span>

//               <div className="flex items-center gap-2">
//                 <Select
//                   value={String(pageSize)}
//                   onValueChange={(v) => setPageSize(Number(v))}
//                 >
//                   <SelectTrigger className="w-[110px]">
//                     <SelectValue />
//                   </SelectTrigger>
//                   <SelectContent>
//                     <SelectItem value="5">5 / page</SelectItem>
//                     <SelectItem value="10">10 / page</SelectItem>
//                     <SelectItem value="20">20 / page</SelectItem>
//                   </SelectContent>
//                 </Select>

//                 <Button
//                   size="sm"
//                   variant="outline"
//                   disabled={page === 1}
//                   onClick={() => setPage((p) => p - 1)}
//                 >
//                   Previous
//                 </Button>
//                 <Button
//                   size="sm"
//                   variant="outline"
//                   disabled={page >= totalPages}
//                   onClick={() => setPage((p) => p + 1)}
//                 >
//                   Next
//                 </Button>
//               </div>
//             </div>
//           </>
//         )}
//       </CardContent>
//     </Card>
//   )
// }


// NAO ESTA A SER USADO NO MOMENTO