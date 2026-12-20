import { baseApi } from "./baseApi";

const getOccurrenceTags = (result) => {
  const tags = ["Events"];
  if (result?.occurrences) {
    result.occurrences.forEach((occ) => {
      if (occ.id != null)
        tags.push({ type: "Events", id: `occurrence-${occ.id}` });
      if (occ.recurringEventId != null)
        tags.push({ type: "Events", id: occ.recurringEventId });
      if (occ.eventId != null) tags.push({ type: "Events", id: occ.eventId });
      if (occ.subOccurrences) {
        occ.subOccurrences.forEach((sub) => {
          if (sub.id != null)
            tags.push({ type: "Events", id: `occurrence-${sub.id}` });
        });
      }
    });
  }
  return tags;
};

const fixOvernightEvents = (response) => {
  if (!response) return response;

  const clone = JSON.parse(JSON.stringify(response));

  const fix = (ev) => {
    if (!ev || !ev.startTime || !ev.endTime) return;
    const start = new Date(ev.startTime);
    const end = new Date(ev.endTime);
    if (end < start) {
      end.setTime(end.getTime() + 24 * 60 * 60 * 1000);
      const isZ = ev.endTime.endsWith("Z");
      const newStr = end.toISOString().split(".")[0];
      ev.endTime = isZ ? newStr + "Z" : newStr;
    }

    if (ev.subOccurrences) {
      ev.subOccurrences.forEach(fix);
    }
  };

  if (Array.isArray(clone)) {
    clone.forEach(fix);
  } else if (clone.events) {
    clone.events.forEach(fix);
  } else if (clone.items) {
    clone.items.forEach(fix);
  } else {
    fix(clone);
  }

  return clone;
};

const buildDiscoverParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === null || value === undefined || value === "") return;
    if (Array.isArray(value)) {
      const items = value.filter(
        (item) => item !== null && item !== undefined && item !== "",
      );
      if (items.length) cleaned[key] = items.join(",");
      return;
    }
    cleaned[key] = value;
  });
  return cleaned;
};

export const eventsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // GET /api/v1/Events/{eventId}
    getEventById: builder.query({
      query: (eventId) => `/teacher/EventsPublic/${eventId}`,
      transformResponse: fixOvernightEvents,
      providesTags: (result, error, eventId) => [
        { type: "Events", id: eventId },
      ],
    }),

    // GET /api/v1/Events/occurrences/{occurrenceId}
    getEventOccurrenceById: builder.query({
      query: (occurrenceId) => `/teacher/EventsPublic/occurrence/${occurrenceId}`,
      transformResponse: fixOvernightEvents,
      providesTags: (result, error, occurrenceId) => [
        { type: "Events", id: `occurrence-${occurrenceId}` },
      ],
    }),

    // PUT /api/v1/Events/{eventId}
    updateEvent: builder.mutation({
      query: ({ eventId, payload }) => ({
        url: `/teacher/Events/${eventId}`,
        method: "PUT",
        body: payload,
      }),
      invalidatesTags: (result, error, { eventId }) => [
        { type: "Events", id: eventId },
        "Events",
      ],
    }),

    // DELETE /api/v1/Events/{eventId}
    deleteEvent: builder.mutation({
      query: (eventId) => ({
        url: `/teacher/Events/${eventId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Events"], // Only invalidate lists, not the specific ID to prevent 404 refetch
    }),

    // POST /api/v1/Events
    createEvent: builder.mutation({
      query: (formData) => ({
        url: "/teacher/Events",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Events"],
    }),

    // PUT /api/v1/Events/{eventId}/occurrences/{occurrenceId}
    updateEventOccurrence: builder.mutation({
      query: ({ eventId, occurrenceId, ...data }) => ({
        url: `/teacher/Events/${eventId}/occurrences/${occurrenceId}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: (result, error, { eventId, occurrenceId }) => [
        { type: "Events", id: eventId },
        { type: "Events", id: `occurrence-${occurrenceId}` },
        "Events",
      ],
    }),

    // PUT /api/v1/Events/{eventId}/series
    updateEventSeries: builder.mutation({
      query: ({ eventId, ...data }) => ({
        url: `/teacher/Events/${eventId}/series`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: (result, error, { eventId }) => [
        { type: "Events", id: eventId },
        "Events",
      ],
    }),

    // DELETE /api/v1/Events/{eventId}/occurrences/{occurrenceId}
    cancelEventOccurrence: builder.mutation({
      query: ({ eventId, occurrenceId, reason }) => ({
        url: `/teacher/Events/${eventId}/occurrences/${occurrenceId}`,
        method: "DELETE",
        params: reason ? { reason } : undefined,
      }),
      invalidatesTags: (result, error, { eventId, occurrenceId }) => [
        { type: "Events", id: eventId },
        { type: "Events", id: `occurrence-${occurrenceId}` },
        "Events",
      ],
    }),

    // GET /api/v1/Events/counts
    getEventCounts: builder.query({
      query: (params) => ({
        url: "/teacher/EventsPublic/daily-counts",
        params: buildDiscoverParams(params),
      }),
      providesTags: ["Events"],
    }),

    // GET /api/v1/Events/drafts
    getEventDrafts: builder.query({
      query: () => "/teacher/Events/drafts",
      providesTags: ["Events"],
    }),

    // GET /api/v1/Events/by-date
    getEventsByDate: builder.query({
      query: (params) => ({
        url: "/teacher/EventsPublic/by-date",
        params,
      }),
      // transformResponse: fixOvernightEvents,
      providesTags: ["Events"],
    }),

    // GET /api/v1/Events/registered (teacher)
    getRegisteredEvents: builder.query({
      query: (params) => ({
        url: "/teacher/Events/registered",
        params,
      }),
      transformResponse: fixOvernightEvents,
      providesTags: getOccurrenceTags,
    }),

    // GET /api/student/EventRegistration/registered (student)
    getStudentRegisteredEvents: builder.query({
      query: (params) => ({
        url: "/student/EventRegistration/registered",
        params,
      }),
      transformResponse: fixOvernightEvents,
      providesTags: getOccurrenceTags,
    }),

    // GET /api/v1/Events/mine
    getMyEvents: builder.query({
      query: (params) => ({
        url: "/teacher/Events/my-occurrences",
        params,
      }),
      transformResponse: fixOvernightEvents,
      providesTags: getOccurrenceTags,
    }),

    // POST /api/teacher/Events/occurrences/{occurrenceId}/shared-links
    createSharedLink: builder.mutation({
      query: ({ occurrenceId, ...body }) => ({
        url: `/teacher/Events/occurrences/${occurrenceId}/shared-links`,
        method: "POST",
        body,
      }),
    }),

    // GET /api/teacher/EventsPublic/shared/{token}
    getSharedEvent: builder.query({
      query: (token) => `/teacher/EventsPublic/shared/${token}`,
    }),

    // POST /api/v1/event/registration
    registerForEvent: builder.mutation({
      query: (body) => ({
        url: "/student/EventRegistration",
        method: "POST",
        body,
      }),
      invalidatesTags: (result, error, { eventId, occurrenceId }) => {
        const tags = [{ type: "Events", id: eventId }, "Events"];
        if (occurrenceId) {
          tags.push({ type: "Events", id: `occurrence-${occurrenceId}` });
        }
        return tags;
      },
    }),

    // DELETE /api/v1/Events/{eventId}/registration
    cancelRegistration: builder.mutation({
      query: ({ eventId, ...body }) => ({
        url: `/student/EventRegistration/${eventId}/cancel`,
        method: "POST",
        body,
      }),
      invalidatesTags: (result, error, { eventId, occurrenceId }) => {
        const tags = [{ type: "Events", id: eventId }, "Events"];
        if (occurrenceId) {
          tags.push({ type: "Events", id: `occurrence-${occurrenceId}` });
        }
        return tags;
      },
    }),

    // GET api/teacher/Events/occurrences/{occurrenceId}/registers
    getOccurrenceRegistrations: builder.query({
      query: (occurrenceId) => `/teacher/Events/occurrences/${occurrenceId}/registers`,
      providesTags: (result, error, occurrenceId) => [
        { type: "Events", id: `registrations-${occurrenceId}` },
        "Events",
      ],
    }),

    // GET /teacher/EventsPublic/topics
    getEventTopics: builder.query({
      query: () => "/teacher/EventsPublic/topics",
      providesTags: ["EventTopics"],
    }),

    // GET /teacher/EventsPublic/discover
    discoverEvents: builder.query({
      query: (params) => ({
        url: "/teacher/EventsPublic/discover",
        params: buildDiscoverParams(params),
      }),
      transformResponse: fixOvernightEvents,
      providesTags: ["Events"],
    }),

    // GET /api/student/EventBookmarks
    getMySavedEvents: builder.query({
      query: () => ({
        url: "/student/EventBookmarks",
        method: "GET",
      }),
      providesTags: ["EventBookmarks"],
    }),

    // POST /api/student/EventBookmarks/{eventId}
    saveEventBookmark: builder.mutation({
      query: (eventId) => ({
        url: `/student/EventBookmarks/${eventId}`,
        method: "POST",
      }),
      invalidatesTags: (result, error, eventId) => [
        { type: "Events", id: eventId },
        "Events",
        "EventBookmarks",
      ],
    }),

    // DELETE /api/student/EventBookmarks/{eventId}
    deleteEventBookmark: builder.mutation({
      query: (eventId) => ({
        url: `/student/EventBookmarks/${eventId}`,
        method: "DELETE",
      }),
      invalidatesTags: (result, error, eventId) => [
        { type: "Events", id: eventId },
        "Events",
        "EventBookmarks",
      ],
    }),
  }),
});

export const {
  useGetEventByIdQuery,
  useGetEventOccurrenceByIdQuery,
  useUpdateEventMutation,
  useDeleteEventMutation,
  useCreateEventMutation,
  useUpdateEventOccurrenceMutation,
  useGetEventDraftsQuery,
  useGetEventCountsQuery,
  useGetEventsByDateQuery,
  useGetRegisteredEventsQuery,
  useGetStudentRegisteredEventsQuery,
  useGetMyEventsQuery,
  useCreateSharedLinkMutation,
  useGetSharedEventQuery,
  useRegisterForEventMutation,
  useCancelRegistrationMutation,
  useGetOccurrenceRegistrationsQuery,
  useUpdateEventSeriesMutation,
  useCancelEventOccurrenceMutation,
  useGetEventTopicsQuery,
  useDiscoverEventsQuery,
  useLazyDiscoverEventsQuery,
  useGetMySavedEventsQuery,
  useSaveEventBookmarkMutation,
  useDeleteEventBookmarkMutation,
} = eventsApi;
