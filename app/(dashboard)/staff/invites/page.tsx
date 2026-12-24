'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Copy, Loader2, Mail, RotateCcw, Send, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { ROLE_LABELS, STAFF_ROLES, roleLabel } from '@/lib/roles'

interface StaffInvite {
  id: string
  email: string
  name: string | null
  role: string
  status: string
  expiresAt: string
  createdAt: string
  acceptedAt: string | null
}

const inviteRoles = STAFF_ROLES.filter((role) => role !== 'ADMIN')

export default function StaffInvitesPage() {
  const { toast } = useToast()
  const [invites, setInvites] = useState<StaffInvite[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('NURSE')
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/staff-invites')
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not load staff invites')
      setInvites(data.invites || [])
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Could not load invites',
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    void load()
  }, [load])

  async function sendInvite(event: React.FormEvent) {
    event.preventDefault()
    setSending(true)
    try {
      const response = await fetch('/api/staff-invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), role }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not create the invite')
      toast({ title: 'Invite created', description: data.message })
      if (data.inviteLink && typeof window !== 'undefined') {
        setLastInviteLink(`${window.location.origin}${data.inviteLink}`)
      } else {
        setLastInviteLink(null)
      }
      setName('')
      setEmail('')
      await load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Invite not sent',
        description: error instanceof Error ? error.message : 'Please check the details.',
      })
    } finally {
      setSending(false)
    }
  }

  async function act(invite: StaffInvite, action: 'resend' | 'cancel') {
    try {
      const response = await fetch(`/api/staff-invites/${invite.id}`, {
        method: action === 'resend' ? 'POST' : 'DELETE',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || `Could not ${action} the invite`)
      toast({
        title: action === 'resend' ? 'Invite renewed' : 'Invite cancelled',
        description: data.message,
      })
      if (action === 'resend' && data.inviteLink && typeof window !== 'undefined') {
        setLastInviteLink(`${window.location.origin}${data.inviteLink}`)
      }
      await load()
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Something went wrong',
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  return (
    <div className="page-container space-y-6">
      <div className="flex items-center gap-4">
        <Button asChild variant="ghost" size="icon" aria-label="Back to staff">
          <Link href="/staff">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Staff invites</h1>
          <p className="text-muted-foreground">
            Invite a doctor, nurse, assistant, hygienist, receptionist, lab technician or accountant
            by email. They choose their own password when they accept.
          </p>
        </div>
      </div>

      {lastInviteLink && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-amber-950">
                Email delivery is not configured — share this invite link directly:
              </p>
              <p className="truncate font-mono text-xs text-amber-900">{lastInviteLink}</p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="shrink-0"
              onClick={async () => {
                await navigator.clipboard.writeText(lastInviteLink)
                toast({ title: 'Invite link copied' })
              }}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              Copy link
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" /> Invite a team member
          </CardTitle>
          <CardDescription>
            Clinical support roles can use the queue and patient records, but cannot see billing,
            reports or clinic settings by default.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={sendInvite} className="grid gap-4 md:grid-cols-[1fr_1fr_220px_auto]">
            <div className="space-y-2">
              <Label htmlFor="invite-name">Name</Label>
              <Input
                id="invite-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger aria-label="Invite role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {inviteRoles.map((value) => (
                    <SelectItem key={value} value={value}>
                      {ROLE_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="self-end" disabled={sending}>
              {sending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-2 h-4 w-4" />
              )}
              Send invite
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invites</CardTitle>
          <CardDescription>Pending invites expire after seven days.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading invites…</p>
          ) : invites.length === 0 ? (
            <p className="text-sm text-muted-foreground">No staff invites yet.</p>
          ) : (
            invites.map((invite) => (
              <div
                key={invite.id}
                className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{invite.name || invite.email}</p>
                  <p className="text-sm text-muted-foreground">
                    {invite.email} · {roleLabel(invite.role)} · expires{' '}
                    {new Date(invite.expiresAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={invite.status === 'PENDING' ? 'default' : 'secondary'}>
                    {invite.status.replaceAll('_', ' ')}
                  </Badge>
                  {invite.status === 'PENDING' && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void act(invite, 'resend')}
                      >
                        <RotateCcw className="mr-1 h-4 w-4" /> Resend
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void act(invite, 'cancel')}>
                        <XCircle className="mr-1 h-4 w-4" /> Cancel
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
