import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createMemberRequest,
  fetchMembers,
  fetchPlanFees,
  setMemberStatusRequest,
  updateMemberRequest,
  updatePaymentRequest,
} from "./members-api";
import { EditMemberValues } from "./EditMemberDialog";
import { Member } from "./member-data";
import { Payment, PlanFees, feeFor, todayISO } from "./payments";

export function useMembersQuery({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: ["members"], queryFn: () => fetchMembers(), enabled });
}

/** Server-side member lookup for search-as-you-type UIs. Idle until the caller has a term. */
export function useMemberSearchQuery(search: string) {
  const term = search.trim();

  return useQuery({
    queryKey: ["members", "search", term],
    queryFn: () => fetchMembers(term),
    enabled: term.length > 0,
  });
}

export function usePlanFeesQuery() {
  return useQuery({ queryKey: ["members", "plan-fees"], queryFn: fetchPlanFees, staleTime: Infinity });
}

export function useAddMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMemberRequest,
    onSuccess: (member) => {
      queryClient.setQueryData<Member[]>(["members"], (prev) => (prev ? [member, ...prev] : [member]));
    },
  });
}

/** Swaps the server's copy of a member into the cached list. */
const replaceMember = (prev: Member[] | undefined, member: Member) => prev?.map((m) => (m.id === member.id ? member : m));

export function useUpdateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, values }: { memberId: string; values: EditMemberValues }) => updateMemberRequest(memberId, values),
    onSuccess: (member) => queryClient.setQueryData<Member[]>(["members"], (prev) => replaceMember(prev, member)),
  });
}

export function useSetMemberStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, status }: { memberId: string; status: Member["status"] }) => setMemberStatusRequest(memberId, status),
    onSuccess: (member) => {
      queryClient.setQueryData<Member[]>(["members"], (prev) => replaceMember(prev, member));
      // The roster, check-in search and dashboard counts all read status.
      queryClient.invalidateQueries({ queryKey: ["members"] });
    },
  });
}

/** Mirrors the server's updatePayment rule locally so the toggle/status edit feels instant. */
function applyPaymentPatch(member: Member, period: string, patch: Partial<Payment>, planFees: PlanFees): Member {
  const existing = member.payments.find((p) => p.period === period);
  const base: Payment = existing ?? {
    period,
    amount: feeFor(member.plan, member.paymentMethod, planFees),
    status: "pending",
    verified: false,
    paidOn: null,
  };
  const updated: Payment = { ...base, ...patch };

  if (patch.status && patch.status !== base.status) {
    updated.verified = false;
    updated.paidOn = patch.status === "paid" ? base.paidOn ?? todayISO() : null;
  }

  return {
    ...member,
    payments: existing ? member.payments.map((p) => (p.period === period ? updated : p)) : [updated, ...member.payments],
  };
}

export function useUpdatePayment(planFees: PlanFees | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ memberId, period, patch }: { memberId: string; period: string; patch: Partial<Payment> }) =>
      updatePaymentRequest(memberId, period, patch),
    onMutate: async ({ memberId, period, patch }) => {
      await queryClient.cancelQueries({ queryKey: ["members"] });
      const previous = queryClient.getQueryData<Member[]>(["members"]);

      if (planFees) {
        queryClient.setQueryData<Member[]>(["members"], (prev) =>
          prev?.map((m) => (m.id === memberId ? applyPaymentPatch(m, period, patch, planFees) : m)),
        );
      }

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(["members"], context.previous);
    },
    onSuccess: (member) => {
      queryClient.setQueryData<Member[]>(["members"], (prev) => prev?.map((m) => (m.id === member.id ? member : m)));
    },
    // Rapid toggles can resolve out of order; once they settle, take the server's word for it.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["members"] }),
  });
}
