import { useState, useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useForm } from 'react-hook-form';
import { useSelector } from 'react-redux';

import { useIntl } from 'react-intl';
import { Alert } from '@mui/material';

import { FormContainer, FormActionRow } from '../utils/FormContainers';
import { normelizeCoordinate } from '../utils/InputCoordinate';
import {
  useCreateEntrance,
  useUpdateEntrance,
  useCreateCaveAndEntrance,
  useUpdateCaveAndEntrance,
  useNotification
} from '../../../../hooks';
import FormProgressInfo from '../utils/FormProgressInfo';
import LicenseBox from '../utils/LicenseBox';
import EditTypeSelection from './EditTypeSelection';
import EntranceDetail from './EntranceDetail';
import CaveDetail from './CaveDetail';
import EntranceAttributes from './EntranceAttributes';
import FeaturedImageSelect from './FeaturedImageSelect';
import NetworkLinkSection from './NetworkLinkSection';
import NetworkMembershipSection from './NetworkMembershipSection';
import {
  makeCaveData,
  makeEntranceData,
  hasCaveChanged,
  hasEntranceChanged
} from './transformers';
import { ENTRANCE_ONLY, ENTRANCE_AND_CAVE } from './caveType';

const defaultCaveValues = {
  language: '',
  name: '',
  descriptions: [],
  isDiving: false,
  depth: '',
  length: '',
  temperature: '',
  massif: ''
};

const defaultEntranceValues = {
  name: '',
  description: '',
  descriptionTitle: '',
  isSensitive: false,
  isSensitiveLocked: false,
  hasBat: false,
  dangerFlooding: false,
  dangerCo2: false,
  dangerRockfall: false,
  dangerPollution: false,
  needCleanGear: false,
  needStayOnTrail: false,
  hasRules: false,
  isTouristic: false,
  language: '',
  latitude: '',
  longitude: '',
  precision: '',
  altitude: '',
  yearDiscovery: ''
};

export const EntranceForm = ({
  caveValues = null,
  entranceValues = null,
  onCancel,
  onCreated
}) => {
  const isNewEntrance = entranceValues === null || caveValues === null;

  const { locale, AVAILABLE_LANGUAGES } = useSelector(state => state.intl);

  defaultCaveValues.language = AVAILABLE_LANGUAGES[locale].id;
  defaultEntranceValues.language = AVAILABLE_LANGUAGES[locale].id;

  // Four mutations wired at once — the form picks which pair to fire based
  // on isNewEntrance and entityType (see onSubmit). The read side used to
  // pull four Redux slices (create/update × cave/entrance); with hooks we
  // pick the active mutation object and read isPending/error from it.
  const createEntranceMutation = useCreateEntrance({ onSuccess: onCreated });
  const updateEntranceMutation = useUpdateEntrance();
  const createCaveAndEntranceMutation = useCreateCaveAndEntrance({
    onSuccess: onCreated
  });
  const updateCaveAndEntranceMutation = useUpdateCaveAndEntrance();

  const { formatMessage } = useIntl();
  const { onInfo } = useNotification();
  const entityTypeInitialValue = useMemo(
    () =>
      caveValues?.entrances?.length > 1 ? ENTRANCE_ONLY : ENTRANCE_AND_CAVE,
    [caveValues?.entrances?.length]
  );
  const [entityType, setEntityType] = useState(entityTypeInitialValue);
  // The name of the cave/network selected via search in create mode (edit
  // mode already knows it statically from caveValues). Not a form value: used
  // only to render a named link to that network in CaveDetail.
  const [selectedCave, setSelectedCave] = useState(null);
  const [submissionType, setSubmissionType] = useState(null);
  const mutations = {
    createEntrance: createEntranceMutation,
    createCaveAndEntrance: createCaveAndEntranceMutation,
    updateEntrance: updateEntranceMutation,
    updateCaveAndEntrance: updateCaveAndEntranceMutation
  };

  const defaultFormValues = useMemo(
    () => ({
      entrance: { ...defaultEntranceValues, ...(entranceValues ?? {}) },
      cave: caveValues || defaultCaveValues
    }),
    // Initial values belong to this editing session; refetches must not erase edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const {
    handleSubmit,
    reset,
    control,
    getValues,
    setValue,
    watch,
    formState: { errors, isSubmitting, isSubmitSuccessful }
  } = useForm({
    defaultValues: defaultFormValues,
    mode: 'onTouched',
    reValidateMode: 'onChange'
  });

  const caveId = watch('cave.id');

  const handleUpdateEntityType = type => {
    setEntityType(type);
    const values = getValues();
    // Clear any previously linked network's data on every toggle (both
    // directions): otherwise cave.id/depth/length/... from an earlier search
    // selection lingers in the form even after the search box is cleared or
    // the checkbox is unchecked and rechecked, showing a stale "shared
    // network" link/values for a network that's no longer actually selected.
    reset({
      ...values,
      cave: {
        ...values.cave,
        id: null,
        depth: null,
        length: null,
        temperature: null,
        isDiving: false
      }
    });
  };

  const handleReset = useCallback(() => {
    reset(undefined, { keepValues: true, keepErrors: false });
  }, [reset]);

  const onSubmit = async data => {
    const caveData = {
      ...makeCaveData(data),
      id: caveValues?.id
    };
    const entranceDataFmt = {
      ...makeEntranceData(data, entityType, entranceValues),
      id: entranceValues?.id
    };
    if (entranceDataFmt.longitude != null) {
      entranceDataFmt.longitude = normelizeCoordinate(
        entranceDataFmt.longitude
      );
      entranceDataFmt.latitude = normelizeCoordinate(entranceDataFmt.latitude);
    }

    if (isNewEntrance) {
      if (entityType === ENTRANCE_AND_CAVE) {
        setSubmissionType('createCaveAndEntrance');
        createCaveAndEntranceMutation.mutate({
          caveData,
          entranceData: entranceDataFmt
        });
      } else {
        setSubmissionType('createEntrance');
        createEntranceMutation.mutate(entranceDataFmt);
      }
    } else {
      const caveUnchanged =
        entityType !== ENTRANCE_AND_CAVE ||
        !hasCaveChanged(caveData, caveValues);

      const entranceUnchanged = !hasEntranceChanged(
        entranceDataFmt,
        entranceValues
      );

      if (caveUnchanged && entranceUnchanged) {
        onInfo(formatMessage({ id: 'No changes detected' }));
        return;
      }
      if (entityType === ENTRANCE_AND_CAVE && !caveUnchanged) {
        setSubmissionType('updateCaveAndEntrance');
        updateCaveAndEntranceMutation.mutate({
          caveData,
          entranceData: entranceDataFmt
        });
      } else {
        setSubmissionType('updateEntrance');
        updateEntranceMutation.mutate(entranceDataFmt);
      }
    }
  };

  const activeMutation = (() => {
    if (submissionType) return mutations[submissionType];
    if (isNewEntrance)
      return entityType === ENTRANCE_AND_CAVE
        ? createCaveAndEntranceMutation
        : createEntranceMutation;
    return entityType === ENTRANCE_AND_CAVE
      ? updateCaveAndEntranceMutation
      : updateEntranceMutation;
  })();

  if (isSubmitSuccessful && submissionType && !activeMutation.isError) {
    // For the combined create flow, data is `{cave, entrance}`; for the
    // single-entrance create, it's the entrance itself.
    const createdEntranceId = isNewEntrance
      ? (activeMutation.data?.entrance?.id ?? activeMutation.data?.id)
      : entranceValues?.id;
    return (
      <FormProgressInfo
        isLoading={
          activeMutation.isPending || (isNewEntrance && !createdEntranceId)
        }
        isError={activeMutation.isError}
        labelLoading={
          isNewEntrance ? 'Creating entrance...' : 'Updating entrance...'
        }
        labelError="A server error occurred"
        resetFn={handleReset}
        getRedirectFn={() =>
          createdEntranceId ? `/ui/entrances/${createdEntranceId}` : ''
        }
      />
    );
  }

  return (
    <FormContainer>
      <form noValidate autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
        {activeMutation.isError && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {formatMessage({ id: 'A server error occurred' })}
          </Alert>
        )}
        <EditTypeSelection
          control={control}
          errors={errors}
          entityType={entityType}
          isNewEntrance={isNewEntrance}
          setValue={setValue}
        />
        <EntranceDetail
          control={control}
          errors={errors}
          getValues={getValues}
          isNewEntrance={isNewEntrance}
          onLocationAccuracyChange={accuracy =>
            setValue('entrance.precision', accuracy, {
              shouldDirty: true,
              shouldValidate: true
            })
          }
        />
        {isNewEntrance ? (
          <NetworkLinkSection
            control={control}
            errors={errors}
            entityType={entityType}
            updateEntityType={handleUpdateEntityType}
            selectedCave={selectedCave}
            onSelectedCaveChange={setSelectedCave}
            setValue={setValue}
          />
        ) : (
          <NetworkMembershipSection
            entranceId={entranceValues?.id}
            isNetwork={entityType === ENTRANCE_ONLY}
            networkSize={caveValues?.entrances?.length}
            caveId={caveValues?.id}
            caveName={caveValues?.name}
          />
        )}
        <CaveDetail
          control={control}
          errors={errors}
          isReadonly={entityType === ENTRANCE_ONLY}
          isShared={entityType === ENTRANCE_ONLY}
          caveId={caveId}
          caveName={isNewEntrance ? selectedCave?.name : caveValues?.name}
        />
        <EntranceAttributes control={control} />
        {!isNewEntrance && (
          <FeaturedImageSelect
            control={control}
            documents={entranceValues?.documents}
          />
        )}
        <FormActionRow
          isNew={isNewEntrance}
          isSubmitting={isSubmitting || activeMutation.isPending}
          disabled={isSubmitting || activeMutation.isPending}
          onCancel={onCancel}
        />
      </form>
      <LicenseBox />
    </FormContainer>
  );
};

EntranceForm.propTypes = {
  entranceValues: PropTypes.shape({
    id: PropTypes.number,
    featuredFile: PropTypes.number,
    documents: FeaturedImageSelect.propTypes.documents,
    name: PropTypes.string,
    description: PropTypes.string,
    descriptionTitle: PropTypes.string,
    language: PropTypes.string,
    latitude: PropTypes.number,
    longitude: PropTypes.number,
    precision: PropTypes.number,
    isSensitive: PropTypes.bool,
    isSensitiveLocked: PropTypes.bool,
    hasBat: PropTypes.bool,
    dangerFlooding: PropTypes.bool,
    dangerCo2: PropTypes.bool,
    dangerRockfall: PropTypes.bool,
    dangerPollution: PropTypes.bool,
    needCleanGear: PropTypes.bool,
    needStayOnTrail: PropTypes.bool,
    hasRules: PropTypes.bool,
    isTouristic: PropTypes.bool
  }),
  caveValues: PropTypes.shape({
    name: PropTypes.string,
    language: PropTypes.string,
    isDiving: PropTypes.bool,
    depth: PropTypes.number,
    length: PropTypes.number
  }),
  onCancel: PropTypes.func,
  onCreated: PropTypes.func
};

export default EntranceForm;
