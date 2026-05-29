import { useListMeetings, useGetMeetingStats, useDeleteMeeting, getListMeetingsQueryKey, getGetMeetingStatsQueryKey } from "@workspace/api-client-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/currencies";
import { Link } from "wouter";
import { Calendar, Clock, DollarSign, Search, Users, Trash2, ArrowRight } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

export default function History() {
  const [search, setSearch] = useState("");
  const { data: stats, isLoading: statsLoading } = useGetMeetingStats();
  const { data: meetings, isLoading: meetingsLoading } = useListMeetings({ search: search || undefined });
  const deleteMeeting = useDeleteMeeting();
  const queryClient = useQueryClient();

  const handleDelete = (id: number) => {
    if (!confirm("Are you sure you want to delete this meeting?")) return;
    
    deleteMeeting.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMeetingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
        toast.success("Meeting deleted");
      }
    });
  };

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-6xl space-y-8">
      
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Meeting History</h1>
        <p className="text-muted-foreground mt-2">Track your team's time investment across all meetings.</p>
      </div>

      {statsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Total Spent</p>
                  <p className="text-3xl font-bold text-primary">{formatCurrency(stats.totalCost)}</p>
                </div>
                <div className="p-2 bg-primary/10 rounded-full">
                  <DollarSign className="w-5 h-5 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Avg Cost / Meeting</p>
                  <p className="text-3xl font-bold">{formatCurrency(stats.avgCost)}</p>
                </div>
                <div className="p-2 bg-accent/10 rounded-full">
                  <DollarSign className="w-5 h-5 text-accent" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Total Meetings</p>
                  <p className="text-3xl font-bold">{stats.totalMeetings}</p>
                </div>
                <div className="p-2 bg-muted rounded-full">
                  <Calendar className="w-5 h-5 text-muted-foreground" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">Avg Efficiency</p>
                  <p className="text-3xl font-bold">{stats.avgEfficiencyScore.toFixed(0)}</p>
                </div>
                <div className="p-2 bg-muted rounded-full">
                  <Clock className="w-5 h-5 text-muted-foreground" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="flex items-center space-x-2 w-full max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            type="search" 
            placeholder="Search meetings..." 
            className="pl-8" 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {meetingsLoading ? (
        <div className="space-y-4">
          {[1,2,3].map(i => <Skeleton key={i} className="h-40 w-full" />)}
        </div>
      ) : meetings && meetings.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {meetings.map((meeting) => (
            <Card key={meeting.id} className="flex flex-col">
              <CardHeader className="pb-3 flex-row items-start justify-between">
                <div>
                  <CardTitle className="text-xl line-clamp-1">{meeting.title}</CardTitle>
                  <CardDescription className="mt-1">
                    {new Date(meeting.createdAt).toLocaleDateString()}
                  </CardDescription>
                </div>
                <Badge variant={meeting.efficiencyScore > 70 ? "secondary" : "destructive"}>
                  Score: {meeting.efficiencyScore}
                </Badge>
              </CardHeader>
              <CardContent className="flex-1 pb-4">
                <div className="flex items-center gap-6 text-sm text-muted-foreground mb-4">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    <span>{meeting.duration} min</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    <span>{meeting.participantCount}</span>
                  </div>
                </div>
                <p className="text-3xl font-bold text-foreground">
                  {formatCurrency(meeting.totalCost, meeting.currency)}
                </p>
              </CardContent>
              <CardFooter className="pt-4 border-t border-border/50 flex justify-between">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-destructive hover:bg-destructive/10"
                  onClick={() => handleDelete(meeting.id)}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </Button>
                <Link href={`/history/${meeting.id}`}>
                  <Button variant="outline" size="sm">
                    Details
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-card rounded-lg border border-border border-dashed">
          <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No meetings found</h3>
          <p className="text-muted-foreground mt-1 max-w-sm mx-auto">
            You haven't saved any meetings yet, or no meetings match your search.
          </p>
          <Link href="/">
            <Button className="mt-6">Calculate a Meeting</Button>
          </Link>
        </div>
      )}

    </div>
  );
}
