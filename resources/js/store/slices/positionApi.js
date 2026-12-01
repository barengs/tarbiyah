import { apiSlice } from './apiSlice';

export const positionApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        getPositions: builder.query({
            query: (params) => ({
                url: 'master/positions',
                params,
            }),
            providesTags: ['Position'],
        }),
        createPosition: builder.mutation({
            query: (data) => ({
                url: 'master/positions',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['Position'],
        }),
        updatePosition: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `master/positions/${id}`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: ['Position'],
        }),
        deletePosition: builder.mutation({
            query: (id) => ({
                url: `master/positions/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Position'],
        }),
    }),
});

export const {
    useGetPositionsQuery,
    useCreatePositionMutation,
    useUpdatePositionMutation,
    useDeletePositionMutation,
} = positionApi;
