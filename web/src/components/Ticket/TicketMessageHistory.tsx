import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { MessageSquare, User, Clock, Paperclip, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { get_messages_by_ticket } from '@/Services/MessageServices'
import { getUserById } from '@/Services/TicketService'
import { useQuery } from '@tanstack/react-query'

interface Message {
  id: number
  ticketID: number
  senderID: string
  content: string
  attachmentURL?: string | null
  createdAt: string
}




const formatDate = (dateString: string) => {
  const date = new Date(dateString)
  return date.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

const formatTime = (dateString: string) => {
  const date = new Date(dateString)
  return date.toLocaleTimeString('pt-PT', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

const formatDateTime = (dateString: string) => {
  return `${formatDate(dateString)} às ${formatTime(dateString)}`
}

export default function TicketMessagesHistory( ticketId : number) {


  const {data:messages ,isLoading , isError } = useQuery({
    queryKey:["messages",ticketId],
    queryFn:()=>get_messages_by_ticket(ticketId)
    
  })


  if (isLoading) {
    return (
      <div className="w-full h-full flex flex-col bg-gradient-to-br from-gray-50 to-blue-50/20 rounded-xl p-6">
        <div className="flex items-center justify-center flex-1">
          <div className="animate-pulse space-y-4 w-full max-w-2xl">
            <div className="h-20 bg-gray-200 rounded-xl"></div>
            <div className="h-20 bg-gray-200 rounded-xl"></div>
            <div className="h-20 bg-gray-200 rounded-xl"></div>
          </div>
        </div>
      </div>
    )
  }
  if (isError) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <div className="text-center">
          <div className="bg-red-100 rounded-full h-16 w-16 flex items-center justify-center mx-auto mb-4">
            <MessageSquare className="h-8 w-8 text-red-400" />
          </div>
          <p className="text-gray-900 font-medium text-lg mb-1">Failed to load messages</p>
          <p className="text-gray-500 text-sm">
            An error occurred while fetching the message history. Please try again later.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full h-full flex flex-col bg-gradient-to-br from-gray-50 to-blue-50/20 rounded-xl p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 bg-blue-100 rounded-lg">
            <MessageSquare className="h-5 w-5 text-blue-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900">
            Messages
          </h2>
          <Badge variant="secondary" className="ml-2">
            {messages.length}
          </Badge>
        </div>
        <p className="text-sm text-gray-600 ml-12">
          Conversation history for this ticket
        </p>
      </div>
      
      {messages.length === 0 ? (
        <Card className="border border-gray-200 rounded-xl p-12 bg-white shadow-sm flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-flex p-4 bg-blue-100 rounded-full mb-4">
              <MessageSquare className="h-8 w-8 text-blue-400" />
            </div>
            <p className="text-gray-900 font-medium text-lg mb-1">No Messages Yet</p>
            <p className="text-gray-500 text-sm">
              Start a conversation to communicate about this ticket
            </p>
          </div>
        </Card>
      ) : (
        <div className="flex-1 overflow-auto space-y-4 pb-4">
          {messages.map((message, index) => {
            const senderName =message.senderName
            const isFirstOfDay = index === 0 || 
              formatDate(message.createdAt) !== formatDate(messages[index - 1].createdAt)

            return (
              <div key={message.id}>
                {/* Date divider */}
                {isFirstOfDay && (
                  <div className="flex items-center gap-3 my-6">
                    <div className="flex-1 h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
                    <span className="text-xs font-medium text-gray-500 bg-white px-3 py-1 rounded-full border border-gray-200">
                      {formatDate(message.createdAt)}
                    </span>
                    <div className="flex-1 h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent"></div>
                  </div>
                )}

                {/* Message card */}
                <Card className="border border-blue-200 bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all duration-200 hover:border-blue-300">
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 rounded-full">
                          <User className="h-4 w-4 text-blue-600" />
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold text-gray-900">
                            {senderName}
                          </span>
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Clock className="h-3 w-3" />
                            <span>{formatTime(message.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Message content */}
                    <div className="pl-11">
                      <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                        {message.content}
                      </p>

                      {/* Attachment */}
                      {message.attachmentURL && (
                        <div className="mt-3 inline-flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors">
                          <Paperclip className="h-4 w-4 text-blue-600" />
                          <a
                            href={message.attachmentURL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                          >
                            View attachment
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </div>
            )
          })}
        </div>
      )}

      {/* Send new message indicator (opcional) */}
      {messages.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-200">
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Send className="h-4 w-4" />
            <span>Use the message form below to send a new message</span>
          </div>
        </div>
      )}
    </div>
  )
}