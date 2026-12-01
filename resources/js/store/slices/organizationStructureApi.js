import { apiSlice } from './apiSlice';

export const organizationStructureApi = apiSlice.injectEndpoints({
    endpoints: (builder) => ({
        getOrganizationStructures: builder.query({
            query: (params) => ({
                url: 'master/organization-structures',
                params,
            }),
            providesTags: ['OrganizationStructure'],
        }),
        getOrganizationStructure: builder.query({
            query: (id) => `master/organization-structures/${id}`,
            providesTags: (result, error, id) => [{ type: 'OrganizationStructure', id }],
        }),
        createOrganizationStructure: builder.mutation({
            query: (data) => ({
                url: 'master/organization-structures',
                method: 'POST',
                body: data,
            }),
            invalidatesTags: ['OrganizationStructure', 'Institution'],
        }),
        updateOrganizationStructure: builder.mutation({
            query: ({ id, ...data }) => ({
                url: `master/organization-structures/${id}`,
                method: 'PUT',
                body: data,
            }),
            invalidatesTags: (result, error, { id }) => [
                'OrganizationStructure',
                { type: 'OrganizationStructure', id },
                'Institution',
            ],
        }),
        deleteOrganizationStructure: builder.mutation({
            query: (id) => ({
                url: `master/organization-structures/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['OrganizationStructure', 'Institution'],
        }),
    }),
});

export const {
    useGetOrganizationStructuresQuery,
    useGetOrganizationStructureQuery,
    useCreateOrganizationStructureMutation,
    useUpdateOrganizationStructureMutation,
    useDeleteOrganizationStructureMutation,
} = organizationStructureApi;
