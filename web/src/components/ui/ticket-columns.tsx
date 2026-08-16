import { type ColumnDef } from "@tanstack/react-table"
import type Ticket from "@/types/ticket"
import { ArrowUpDown, User } from "lucide-react"
import { getStatusConfig, getPriorityConfig } from '@/consts/ticketColorsConfig'
import { toPascalCase } from '@/utils/camelCase'
import type { TicketFromAPI } from "@/Services/TicketService"


const formatDate = (value: string | null | undefined) => {
  if (!value) return "-"
  const d = new Date(value)
  if (isNaN(d.getTime())) return value
  return d.toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export const ticketColumns: ColumnDef<TicketFromAPI>[] = [
    {
        accessorKey: "creatorName",
        header: ({ column }) => (
          <button
            className="flex items-center gap-2 hover:text-orange-600 transition-colors"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Created By
            <User className="h-4 w-4" />
          </button>
        ),
        cell: ({ row }) => {
          const value = row.getValue("creatorName") as string 
          return <span className="text-gray-800 font-bold  uppercase">{value}</span>
        }
      },
  {
    accessorKey: "ticketStatus",
    header: ({ column }) => (
      <button
        className="flex items-center gap-2 hover:text-orange-600 transition-colors"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Status
        <ArrowUpDown className="h-4 w-4" />
      </button>
    ),
    cell: ({ row }) => {
      const status = row.getValue("ticketStatus") as string
      const statusConfig = getStatusConfig(status)
      return (
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold text-xs"
          style={{
            color: statusConfig.color,
            backgroundColor: statusConfig.bgColor,
            border: `1px solid ${statusConfig.color}40`,
          }}
        >
          <statusConfig.icon className="h-3 w-3" />
          {toPascalCase(status)}
        </span>
      )
    }
  },
  {
    accessorKey: "ticketPriority",
    header: ({ column }) => (
      <button
        className="flex items-center gap-2 hover:text-orange-600 transition-colors"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Priority
        <ArrowUpDown className="h-4 w-4" />
      </button>
    ),
    cell: ({ row }) => {
      const priority = row.getValue("ticketPriority") as string
      const priorityConfig = getPriorityConfig(priority)
      return (
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold text-xs"
          style={{
            color: priorityConfig.color,
            backgroundColor: priorityConfig.bgColor,
            border: `1px solid ${priorityConfig.color}40`,
          }}
        >
          {typeof priorityConfig.icon === 'string' ? (
            <span>{priorityConfig.icon}</span>
          ) : (
            <priorityConfig.icon className="h-3 w-3" />
          )}
          {toPascalCase(priority)}
        </span>
      )
    }
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => (
      <button
        className="flex items-center gap-2 hover:text-orange-600 transition-colors"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Created At
        <ArrowUpDown className="h-4 w-4" />
      </button>
    ),
    cell: ({ row }) => {
      const value = row.getValue("createdAt") as string | null
      return <span className="text-gray-600">{formatDate(value)}</span>
    },
  },
  {
    accessorKey: "updatedAt",
    header: ({ column }) => (
      <button
        className="flex items-center gap-2 hover:text-orange-600 transition-colors"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Last Update
        <ArrowUpDown className="h-4 w-4" />
      </button>
    ),
    cell: ({ row }) => {
      const value = row.getValue("updatedAt") as string | null
      return <span className="text-gray-600">{formatDate(value)}</span>
    },
  },
  {
    id: "closedAt",
    accessorFn: (row) => row.closedAt,
    header: ({ column }) => (
      <button
        className="flex items-center gap-2 hover:text-orange-600 transition-colors"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Closed At
        <ArrowUpDown className="h-4 w-4" />
      </button>
    ),
    cell: ({ getValue }) => {
      const value = getValue() as string | null
      return value ? (
        <span className="text-gray-600">{formatDate(value)}</span>
      ) : (
        <span className="italic text-gray-400 text-sm">Awaiting closure</span>
      )
    }
  },
  {
    accessorKey: "serviceName",
    header: ({ column }) => (
      <button
        className="flex items-center gap-2 hover:text-orange-600 transition-colors"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Service
        <ArrowUpDown className="h-4 w-4" />
      </button>
    ),
    cell: ({ row }) => {
      const value = row.getValue("serviceName") as string
      return <span className="font-medium text-gray-800">{value}</span>
    }
  },
  {
    accessorKey: "categoryName",
    header: ({ column }) => (
      <button
        className="flex items-center gap-2 hover:text-orange-600 transition-colors"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
      >
        Category
        <ArrowUpDown className="h-4 w-4" />
      </button>
    ),
    cell: ({ row }) => {
      const value = row.getValue("categoryName") as string
      return <span className="font-medium text-gray-800">{value}</span>
    }
  },
]