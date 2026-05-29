import { useState } from "react";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useCreateMeeting, getListMeetingsQueryKey, getGetMeetingStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardHeader, CardTitle, CardContent, CardFooter, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Users, Save, DollarSign } from "lucide-react";
import { toast } from "sonner";
import { CURRENCIES, formatCurrency } from "@/lib/currencies";
import { calculateIndividualCost, calculateTotalCost, getMeetingRecommendation } from "@/lib/cost-calculator";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as ChartTooltip, Legend } from "recharts";

const participantSchema = z.object({
  name: z.string().min(1, "Name is required"),
  role: z.string().optional(),
  hourlyCost: z.coerce.number().min(1, "Cost must be > 0"),
});

const formSchema = z.object({
  title: z.string().min(1, "Title is required"),
  duration: z.coerce.number().min(1, "Duration must be > 0"),
  agenda: z.string().optional(),
  currency: z.string().default("USD"),
  participants: z.array(participantSchema).min(1, "At least one participant is required"),
});

const CHART_COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

export default function Home() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const createMeeting = useCreateMeeting();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      duration: 60,
      agenda: "",
      currency: "USD",
      participants: [{ name: "", role: "", hourlyCost: 100 }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "participants",
  });

  const watchAllFields = form.watch();
  const totalCost = calculateTotalCost(watchAllFields.participants, watchAllFields.duration || 0);
  const recommendation = getMeetingRecommendation(
    watchAllFields.participants, 
    watchAllFields.duration || 0, 
    watchAllFields.agenda || "", 
    totalCost
  );

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    const recommendationScore = recommendation?.score || 0;
    const recommendationText = recommendation?.text || "No recommendation available";

    createMeeting.mutate({
      data: {
        ...values,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMeetingsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMeetingStatsQueryKey() });
        toast.success("Meeting saved successfully");
        setLocation("/history");
      },
      onError: (err) => {
        toast.error("Failed to save meeting");
        console.error(err);
      }
    });
  };

  const chartData = watchAllFields.participants
    .filter(p => p.name && p.hourlyCost > 0)
    .map(p => ({
      name: p.name,
      value: calculateIndividualCost(p.hourlyCost, watchAllFields.duration || 0)
    }));

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Meeting Cost Calculator</h1>
        <p className="text-muted-foreground mt-2">See the true cost of your time. Plan smarter.</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 space-y-8">
            <Card>
              <CardHeader>
                <CardTitle>Meeting Details</CardTitle>
                <CardDescription>Core information about the meeting.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Meeting Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Q3 Roadmap Planning" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="duration"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Duration (minutes)</FormLabel>
                        <FormControl>
                          <Input type="number" min="1" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Currency</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select currency" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {Object.entries(CURRENCIES).map(([code, { name, symbol }]) => (
                              <SelectItem key={code} value={code}>
                                {code} ({symbol}) - {name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="agenda"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Agenda (Optional but recommended)</FormLabel>
                      <FormControl>
                        <Textarea placeholder="What needs to be achieved in this meeting?" className="h-24" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Participants</CardTitle>
                  <CardDescription>Who is attending and what is their time worth?</CardDescription>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => append({ name: "", role: "", hourlyCost: 100 })}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Person
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {fields.map((field, index) => (
                  <div key={field.id} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end p-4 border rounded-md bg-secondary/20">
                    <div className="md:col-span-4">
                      <FormField
                        control={form.control}
                        name={`participants.${index}.name`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={index !== 0 ? "md:hidden" : ""}>Name</FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <FormField
                        control={form.control}
                        name={`participants.${index}.role`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={index !== 0 ? "md:hidden" : ""}>Role</FormLabel>
                            <FormControl>
                              <Input placeholder="Engineer" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="md:col-span-4">
                      <FormField
                        control={form.control}
                        name={`participants.${index}.hourlyCost`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={index !== 0 ? "md:hidden" : ""}>Hourly Rate</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                  <span className="text-muted-foreground text-sm">{CURRENCIES[watchAllFields.currency as keyof typeof CURRENCIES]?.symbol}</span>
                                </div>
                                <Input type="number" min="0" className="pl-7" {...field} />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="md:col-span-1 flex justify-end">
                      <Button 
                        type="button" 
                        variant="ghost" 
                        size="icon" 
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => remove(index)}
                        disabled={fields.length === 1}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="border-primary/20 shadow-md">
              <CardHeader className="bg-primary/5 pb-4">
                <CardTitle className="text-center text-muted-foreground text-sm uppercase tracking-wider font-semibold">Total Meeting Cost</CardTitle>
                <div className="text-center text-4xl font-bold tracking-tighter mt-2 text-primary">
                  {formatCurrency(totalCost, watchAllFields.currency)}
                </div>
              </CardHeader>
              <CardContent className="pt-6 space-y-6">
                
                {recommendation && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Efficiency Score</span>
                      <Badge variant={recommendation.badge as any}>{recommendation.score}/100</Badge>
                    </div>
                    <Progress value={recommendation.score} className="h-2" 
                      indicatorColor={
                        recommendation.score < 40 ? "bg-destructive" : 
                        recommendation.score < 70 ? "bg-amber-500" : "bg-accent"
                      }
                    />
                    <p className="text-sm text-muted-foreground mt-2 font-medium bg-muted p-3 rounded-md">
                      {recommendation.text}
                    </p>
                  </div>
                )}

                {chartData.length > 0 && chartData.some(d => d.value > 0) && (
                  <div className="h-48 w-full mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <ChartTooltip 
                          formatter={(value: number) => formatCurrency(value, watchAllFields.currency)}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}

              </CardContent>
              <CardFooter className="bg-muted/30 pt-4">
                <Button type="submit" className="w-full h-12 text-md" disabled={createMeeting.isPending}>
                  {createMeeting.isPending ? "Saving..." : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Save Meeting
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>
          
        </form>
      </Form>
    </div>
  );
}
