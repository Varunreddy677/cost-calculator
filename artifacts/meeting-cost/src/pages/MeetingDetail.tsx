import { useGetMeeting, getGetMeetingQueryKey } from "@workspace/api-client-react";
import { useParams } from "wouter";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { formatCurrency } from "@/lib/currencies";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as ChartTooltip, Legend } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, Users, Calendar, ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

const CHART_COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

export default function MeetingDetail() {
  const params = useParams();
  const id = Number(params.id);
  
  const { data: meeting, isLoading } = useGetMeeting(id, { 
    query: { enabled: !!id, queryKey: getGetMeetingQueryKey(id) } 
  });

  if (isLoading) {
    return (
      <div className="container mx-auto p-4 md:p-8 max-w-5xl space-y-6">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-20 w-1/2" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-64 md:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="container mx-auto p-8 text-center">
        <h1 className="text-2xl font-bold">Meeting not found</h1>
        <Link href="/history">
          <Button variant="link" className="mt-4">Back to history</Button>
        </Link>
      </div>
    );
  }

  const chartData = meeting.participants.map(p => ({
    name: p.name,
    value: p.individualCost
  }));

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-5xl space-y-8">
      
      <div>
        <Link href="/history">
          <Button variant="ghost" size="sm" className="mb-4 text-muted-foreground -ml-3">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        </Link>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{meeting.title}</h1>
            <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {new Date(meeting.createdAt).toLocaleDateString()}
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {meeting.duration} minutes
              </div>
              <div className="flex items-center gap-1">
                <Users className="w-4 h-4" />
                {meeting.participantCount} participants
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Total Cost</p>
            <p className="text-4xl font-bold text-primary mt-1">{formatCurrency(meeting.totalCost, meeting.currency)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        <div className="lg:col-span-2 space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Analysis & Recommendation</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-4 border-b pb-4">
                <span className="font-medium text-muted-foreground">Efficiency Score</span>
                <Badge className="text-lg px-3 py-1" variant={meeting.efficiencyScore > 70 ? "secondary" : "destructive"}>
                  {meeting.efficiencyScore}/100
                </Badge>
              </div>
              <p className="text-lg">{meeting.recommendation}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Agenda</CardTitle>
            </CardHeader>
            <CardContent>
              {meeting.agenda ? (
                <div className="bg-muted p-4 rounded-md whitespace-pre-wrap font-mono text-sm">
                  {meeting.agenda}
                </div>
              ) : (
                <p className="text-muted-foreground italic">No agenda provided for this meeting.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Participant Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b bg-muted/50">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium text-right">Hourly Rate</th>
                      <th className="px-4 py-3 font-medium text-right">Meeting Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {meeting.participants.map((p) => (
                      <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{p.name}</td>
                        <td className="px-4 py-3 text-muted-foreground">{p.role || "-"}</td>
                        <td className="px-4 py-3 text-right">{formatCurrency(p.hourlyCost, meeting.currency)}/hr</td>
                        <td className="px-4 py-3 text-right font-bold">{formatCurrency(p.individualCost, meeting.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Cost Distribution</CardTitle>
              <CardDescription>Who accounts for the most cost in this meeting?</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <ChartTooltip 
                      formatter={(value: number) => formatCurrency(value, meeting.currency)}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
