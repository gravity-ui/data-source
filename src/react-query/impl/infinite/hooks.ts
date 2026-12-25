import {useMemo} from 'react';

import {skipToken, useInfiniteQuery} from '@tanstack/react-query';
import type {InfiniteData, InfiniteQueryObserverOptions} from '@tanstack/react-query';

import type {
    DataSourceContext,
    DataSourceData,
    DataSourceError,
    DataSourceKey,
    DataSourceOptions,
    DataSourceParams,
    DataSourceRequest,
    DataSourceResponse,
    DataSourceState,
} from '../../../core';
import {useKeepPreviousError} from '../../hooks/useKeepPreviousError';
import {useRefetchInterval} from '../../hooks/useRefetchInterval';
import {normalizeStatus} from '../../utils/normalizeStatus';
import {parseNullablePages} from '../../utils/parseNullablePages';
import {warnDisabledRefetch} from '../../utils/warnDisabledRefetch';
import {wrapRefetch} from '../../utils/wrapRefetch';

import type {AnyInfiniteQueryDataSource, InfiniteQueryObserverExtendedOptions} from './types';
import {composeOptions} from './utils';

const useInfiniteQueryDataOptions = <TDataSource extends AnyInfiniteQueryDataSource>(
    composedOptions: InfiniteQueryObserverExtendedOptions<
        DataSourceResponse<TDataSource>,
        DataSourceError<TDataSource>,
        InfiniteData<DataSourceData<TDataSource>, Partial<DataSourceRequest<TDataSource>>>,
        DataSourceResponse<TDataSource>,
        DataSourceKey,
        Partial<DataSourceRequest<TDataSource>>
    >,
): InfiniteQueryObserverOptions<
    DataSourceResponse<TDataSource>,
    DataSourceError<TDataSource>,
    InfiniteData<DataSourceData<TDataSource>, Partial<DataSourceRequest<TDataSource>>>,
    DataSourceResponse<TDataSource>,
    DataSourceKey,
    Partial<DataSourceRequest<TDataSource>>
> => {
    const {
        queryFn: queryFnOption,
        refetchInterval: refetchIntervalOption,
        keepPreviousError: _keepPreviousError,
        ...restOptions
    } = composedOptions;

    const {queryFn, refetchInterval} = useRefetchInterval(
        refetchIntervalOption,
        queryFnOption,
        parseNullablePages,
    );

    return {...restOptions, queryFn, refetchInterval};
};

export const useInfiniteQueryData = <TDataSource extends AnyInfiniteQueryDataSource>(
    context: DataSourceContext<TDataSource>,
    dataSource: TDataSource,
    params: DataSourceParams<TDataSource>,
    options?: Partial<DataSourceOptions<TDataSource>>,
): DataSourceState<TDataSource> => {
    const extendedOptions = composeOptions(context, dataSource, params, options);
    const composedOptions = useInfiniteQueryDataOptions(extendedOptions);
    const state = useInfiniteQuery(composedOptions);

    const transformedData = useMemo<DataSourceState<TDataSource>['data']>(
        () => state.data?.pages.flat(1) ?? [],
        [state.data],
    );

    const isDisabled = composedOptions.enabled === false || composedOptions.queryFn === skipToken;

    const {state: displayState, forget} = useKeepPreviousError(
        extendedOptions.keepPreviousError,
        state,
        composedOptions.queryKey,
    );

    const refetch = useMemo(
        () => (isDisabled ? warnDisabledRefetch : wrapRefetch(state.refetch, forget)),
        [isDisabled, state.refetch, forget],
    );

    return {
        ...displayState,
        status: normalizeStatus(displayState.status, displayState.fetchStatus),
        data: transformedData,
        originalStatus: state.status,
        originalData: state.data,
        refetch,
    } as DataSourceState<TDataSource>;
};
