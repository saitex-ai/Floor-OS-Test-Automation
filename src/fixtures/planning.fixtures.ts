import { test as base } from '@playwright/test';
import { PersonaSessions } from './planning-personas';
import { PlanningPage } from '../pages/planning/planning.page';
import { TransitionRulesListPage } from '../pages/planning/transition-rules-list.page';
import { TransitionRuleEditorPage } from '../pages/planning/transition-rule-editor.page';
import { TransitionRuleViewPage } from '../pages/planning/transition-rule-view.page';
import { CalendarsListPage } from '../pages/planning/calendars-list.page';
import { CalendarFormPage } from '../pages/planning/calendar-form.page';
import { WorkCentresListPage } from '../pages/planning/work-centres-list.page';
import { WorkCentreFormPage } from '../pages/planning/work-centre-form.page';
import { OperatorsListPage } from '../pages/planning/operators-list.page';
import { OperatorProfilePage } from '../pages/planning/operator-profile.page';
import { MachinesListPage } from '../pages/planning/machines-list.page';
import { MachineFormPage } from '../pages/planning/machine-form.page';
import { FacilityFormPage } from '../pages/planning/facility-form.page';
import { ActivitiesListPage } from '../pages/planning/activities-list.page';
import { ActivityFormPage } from '../pages/planning/activity-form.page';
import { DifficultyGradeListPage } from '../pages/planning/difficulty-grade-list.page';
import { DifficultyGradeFormPage } from '../pages/planning/difficulty-grade-form.page';
import { RecipesListPage } from '../pages/planning/recipes-list.page';
import { RecipeFormPage } from '../pages/planning/recipe-form.page';
import { RecipeDetailPage } from '../pages/planning/recipe-detail.page';
import { OperationFormPage } from '../pages/planning/operation-form.page';
import { OperationsListPage } from '../pages/planning/operations-list.page';
import { OperationMasterFormPage } from '../pages/planning/operation-master-form.page';
import { OperationDetailPage } from '../pages/planning/operation-detail.page';
import { AllowanceFormPage } from '../pages/planning/allowance-form.page';
import { WorkCentreDetailPage } from '../pages/planning/work-centre-detail.page';
import { MachineDetailPage } from '../pages/planning/machine-detail.page';
import { MaintenanceWindowFormPage } from '../pages/planning/maintenance-window-form.page';
import { CalendarDetailPage } from '../pages/planning/calendar-detail.page';
import { AlertTimersListPage } from '../pages/planning/alert-timers-list.page';
import { AlertTimerFormPage } from '../pages/planning/alert-timer-form.page';
import { AlertTimerDetailPage } from '../pages/planning/alert-timer-detail.page';
import { PlanningBoardPage } from '../pages/planning/planning-board.page';
import { TacNewPage } from '../pages/planning/tac-new.page';
import { ApprovalsPage } from '../pages/planning/approvals.page';

interface PlanningFixtures {
  planningPage: PlanningPage;
  transitionRulesListPage: TransitionRulesListPage;
  transitionRuleEditorPage: TransitionRuleEditorPage;
  transitionRuleViewPage: TransitionRuleViewPage;
  calendarsListPage: CalendarsListPage;
  calendarFormPage: CalendarFormPage;
  workCentresListPage: WorkCentresListPage;
  workCentreFormPage: WorkCentreFormPage;
  operatorsListPage: OperatorsListPage;
  operatorProfilePage: OperatorProfilePage;
  machinesListPage: MachinesListPage;
  machineFormPage: MachineFormPage;
  facilityFormPage: FacilityFormPage;
  activitiesListPage: ActivitiesListPage;
  activityFormPage: ActivityFormPage;
  difficultyGradeListPage: DifficultyGradeListPage;
  difficultyGradeFormPage: DifficultyGradeFormPage;
  recipesListPage: RecipesListPage;
  recipeFormPage: RecipeFormPage;
  recipeDetailPage: RecipeDetailPage;
  operationFormPage: OperationFormPage;
  operationsListPage: OperationsListPage;
  operationMasterFormPage: OperationMasterFormPage;
  operationDetailPage: OperationDetailPage;
  allowanceFormPage: AllowanceFormPage;
  workCentreDetailPage: WorkCentreDetailPage;
  machineDetailPage: MachineDetailPage;
  maintenanceWindowFormPage: MaintenanceWindowFormPage;
  calendarDetailPage: CalendarDetailPage;
  alertTimersListPage: AlertTimersListPage;
  alertTimerFormPage: AlertTimerFormPage;
  alertTimerDetailPage: AlertTimerDetailPage;
  planningBoardPage: PlanningBoardPage;
  tacNewPage: TacNewPage;
  approvalsPage: ApprovalsPage;
}

interface PlanningWorkerFixtures {
  /** The read-only / no-access logins, each logged in once per worker — see PersonaSessions. */
  personas: PersonaSessions;
}

/**
 * Fixture set scoped to the Planning module only. Each module gets its own
 * file on purpose — the Planning QA never needs to touch another module's
 * fixtures, and vice versa.
 */
export const test = base.extend<PlanningFixtures, PlanningWorkerFixtures>({
  personas: [
    async ({ browser }, use) => {
      const personas = new PersonaSessions(browser);
      await use(personas);
      await personas.close();
    },
    { scope: 'worker' },
  ],

  planningPage: async ({ page }, use) => {
    await use(new PlanningPage(page));
  },

  transitionRulesListPage: async ({ page }, use) => {
    await use(new TransitionRulesListPage(page));
  },

  transitionRuleEditorPage: async ({ page }, use) => {
    await use(new TransitionRuleEditorPage(page));
  },

  transitionRuleViewPage: async ({ page }, use) => {
    await use(new TransitionRuleViewPage(page));
  },

  calendarsListPage: async ({ page }, use) => {
    await use(new CalendarsListPage(page));
  },

  calendarFormPage: async ({ page }, use) => {
    await use(new CalendarFormPage(page));
  },

  workCentresListPage: async ({ page }, use) => {
    await use(new WorkCentresListPage(page));
  },

  workCentreFormPage: async ({ page }, use) => {
    await use(new WorkCentreFormPage(page));
  },

  operatorsListPage: async ({ page }, use) => {
    await use(new OperatorsListPage(page));
  },

  operatorProfilePage: async ({ page }, use) => {
    await use(new OperatorProfilePage(page));
  },

  machinesListPage: async ({ page }, use) => {
    await use(new MachinesListPage(page));
  },

  machineFormPage: async ({ page }, use) => {
    await use(new MachineFormPage(page));
  },

  facilityFormPage: async ({ page }, use) => {
    await use(new FacilityFormPage(page));
  },

  activitiesListPage: async ({ page }, use) => {
    await use(new ActivitiesListPage(page));
  },

  activityFormPage: async ({ page }, use) => {
    await use(new ActivityFormPage(page));
  },

  difficultyGradeListPage: async ({ page }, use) => {
    await use(new DifficultyGradeListPage(page));
  },

  difficultyGradeFormPage: async ({ page }, use) => {
    await use(new DifficultyGradeFormPage(page));
  },

  recipesListPage: async ({ page }, use) => {
    await use(new RecipesListPage(page));
  },

  recipeFormPage: async ({ page }, use) => {
    await use(new RecipeFormPage(page));
  },

  recipeDetailPage: async ({ page }, use) => {
    await use(new RecipeDetailPage(page));
  },

  operationFormPage: async ({ page }, use) => {
    await use(new OperationFormPage(page));
  },

  operationsListPage: async ({ page }, use) => {
    await use(new OperationsListPage(page));
  },

  operationMasterFormPage: async ({ page }, use) => {
    await use(new OperationMasterFormPage(page));
  },

  operationDetailPage: async ({ page }, use) => {
    await use(new OperationDetailPage(page));
  },

  allowanceFormPage: async ({ page }, use) => {
    await use(new AllowanceFormPage(page));
  },

  workCentreDetailPage: async ({ page }, use) => {
    await use(new WorkCentreDetailPage(page));
  },

  machineDetailPage: async ({ page }, use) => {
    await use(new MachineDetailPage(page));
  },

  maintenanceWindowFormPage: async ({ page }, use) => {
    await use(new MaintenanceWindowFormPage(page));
  },

  calendarDetailPage: async ({ page }, use) => {
    await use(new CalendarDetailPage(page));
  },
  alertTimersListPage: async ({ page }, use) => {
    await use(new AlertTimersListPage(page));
  },
  alertTimerFormPage: async ({ page }, use) => {
    await use(new AlertTimerFormPage(page));
  },
  alertTimerDetailPage: async ({ page }, use) => {
    await use(new AlertTimerDetailPage(page));
  },
  planningBoardPage: async ({ page }, use) => {
    await use(new PlanningBoardPage(page));
  },
  tacNewPage: async ({ page }, use) => {
    await use(new TacNewPage(page));
  },
  approvalsPage: async ({ page }, use) => {
    await use(new ApprovalsPage(page));
  },
});

export { expect } from '@playwright/test';
