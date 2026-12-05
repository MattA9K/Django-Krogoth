import {
  AsyncPipe,
  CurrencyPipe,
  DatePipe,
  DecimalPipe,
  JsonPipe,
  KeyValuePipe,
  LowerCasePipe,
  NgClass,
  NgForOf,
  NgIf,
  NgPlural,
  NgPluralCase,
  NgStyle,
  NgSwitch,
  NgSwitchCase,
  NgSwitchDefault,
  NgTemplateOutlet,
  PercentPipe,
  SlicePipe,
  TitleCasePipe,
  UpperCasePipe,
} from '@angular/common';
import { Type, ɵɵsetNgModuleScope } from '@angular/core';
import {
  CheckboxControlValueAccessor,
  CheckboxRequiredValidator,
  DefaultValueAccessor,
  EmailValidator,
  FormArrayDirective,
  FormArrayName,
  FormControlDirective,
  FormControlName,
  FormGroupDirective,
  FormGroupName,
  FormsModule,
  MaxLengthValidator,
  MaxValidator,
  MinLengthValidator,
  MinValidator,
  NgControlStatus,
  NgControlStatusGroup,
  NgForm,
  NgModel,
  NgModelGroup,
  NgSelectOption,
  NumberValueAccessor,
  PatternValidator,
  RadioControlValueAccessor,
  RangeValueAccessor,
  ReactiveFormsModule,
  RequiredValidator,
  SelectControlValueAccessor,
  SelectMultipleControlValueAccessor,
  ɵInternalFormsSharedModule,
  ɵNgNoValidate,
  ɵNgSelectMultipleOption,
} from '@angular/forms';
import { MatBadge } from '@angular/material/badge';
import {
  MatAnchor,
  MatButton,
  MatFabAnchor,
  MatFabButton,
  MatIconAnchor,
  MatIconButton,
  MatMiniFabAnchor,
  MatMiniFabButton,
} from '@angular/material/button';
import {
  MatButtonToggle,
  MatButtonToggleGroup,
} from '@angular/material/button-toggle';
import {
  MatCard,
  MatCardActions,
  MatCardAvatar,
  MatCardContent,
  MatCardFooter,
  MatCardHeader,
  MatCardImage,
  MatCardSubtitle,
  MatCardTitle,
  MatCardTitleGroup,
} from '@angular/material/card';
import { MatCheckbox } from '@angular/material/checkbox';
import {
  MatChip,
  MatChipListbox,
  MatChipOption,
  MatChipSet,
} from '@angular/material/chips';
import { MatOptgroup, MatOption, MatRipple } from '@angular/material/core';
import { MatDivider } from '@angular/material/divider';
import {
  MatAccordion,
  MatExpansionPanel,
  MatExpansionPanelActionRow,
  MatExpansionPanelDescription,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
} from '@angular/material/expansion';
import {
  MatError,
  MatFormField,
  MatHint,
  MatLabel,
  MatPrefix,
  MatSuffix,
} from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import {
  MatList,
  MatListItem,
  MatListItemAvatar,
  MatListItemIcon,
  MatListItemLine,
  MatListItemMeta,
  MatListItemTitle,
  MatNavList,
} from '@angular/material/list';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatPaginator } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatRadioButton, MatRadioGroup } from '@angular/material/radio';
import { MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import {
  MatTab,
  MatTabContent,
  MatTabGroup,
  MatTabLabel,
} from '@angular/material/tabs';
import { MatToolbar, MatToolbarRow } from '@angular/material/toolbar';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';

/**
 * Production builds of Angular libraries leave out the declarations/exports
 * lists of NgModules (they are only needed by the JIT compiler). KApps are
 * compiled with the JIT compiler at runtime, so put the lists back for the
 * forms modules. This lets KApp templates use [(ngModel)] and reactive forms.
 * Material and Common directives are standalone and need no such repair.
 */
let formsScopeRestored = false;
const restoreFormsModuleScope = (): void => {
  if (formsScopeRestored) {
    return;
  }
  formsScopeRestored = true;

  const shared = [
    ɵNgNoValidate,
    NgSelectOption,
    ɵNgSelectMultipleOption,
    DefaultValueAccessor,
    NumberValueAccessor,
    RangeValueAccessor,
    CheckboxControlValueAccessor,
    SelectControlValueAccessor,
    SelectMultipleControlValueAccessor,
    RadioControlValueAccessor,
    NgControlStatus,
    NgControlStatusGroup,
    RequiredValidator,
    MinLengthValidator,
    MaxLengthValidator,
    PatternValidator,
    CheckboxRequiredValidator,
    EmailValidator,
    MinValidator,
    MaxValidator,
  ];
  ɵɵsetNgModuleScope(ɵInternalFormsSharedModule, {
    declarations: shared,
    exports: shared,
  });

  const templateDriven = [NgModel, NgModelGroup, NgForm];
  ɵɵsetNgModuleScope(FormsModule, {
    declarations: templateDriven,
    exports: [ɵInternalFormsSharedModule, ...templateDriven],
  });

  const reactive = [
    FormControlDirective,
    FormGroupDirective,
    FormArrayDirective,
    FormControlName,
    FormGroupName,
    FormArrayName,
  ];
  ɵɵsetNgModuleScope(ReactiveFormsModule, {
    declarations: reactive,
    exports: [ɵInternalFormsSharedModule, ...reactive],
  });
};

/**
 * Everything a KApp template can use, in addition to Angular's built-in
 * control flow (@if, @for, @switch, @defer) and the global Tailwind classes.
 */
export const kappImports = (): Type<unknown>[] => {
  restoreFormsModuleScope();
  return [
    // @angular/common
    AsyncPipe,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    JsonPipe,
    KeyValuePipe,
    LowerCasePipe,
    NgClass,
    NgForOf,
    NgIf,
    NgPlural,
    NgPluralCase,
    NgStyle,
    NgSwitch,
    NgSwitchCase,
    NgSwitchDefault,
    NgTemplateOutlet,
    PercentPipe,
    SlicePipe,
    TitleCasePipe,
    UpperCasePipe,

    // @angular/forms
    FormsModule,
    ReactiveFormsModule,

    // @angular/router
    RouterLink,
    RouterLinkActive,

    // @angular/material
    MatAccordion,
    MatAnchor,
    MatBadge,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatCard,
    MatCardActions,
    MatCardAvatar,
    MatCardContent,
    MatCardFooter,
    MatCardHeader,
    MatCardImage,
    MatCardSubtitle,
    MatCardTitle,
    MatCardTitleGroup,
    MatCheckbox,
    MatChip,
    MatChipListbox,
    MatChipOption,
    MatChipSet,
    MatDivider,
    MatError,
    MatExpansionPanel,
    MatExpansionPanelActionRow,
    MatExpansionPanelDescription,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatFabAnchor,
    MatFabButton,
    MatFormField,
    MatHint,
    MatIcon,
    MatIconAnchor,
    MatIconButton,
    MatInput,
    MatLabel,
    MatList,
    MatListItem,
    MatListItemAvatar,
    MatListItemIcon,
    MatListItemLine,
    MatListItemMeta,
    MatListItemTitle,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatMiniFabAnchor,
    MatMiniFabButton,
    MatNavList,
    MatOptgroup,
    MatOption,
    MatPaginator,
    MatPrefix,
    MatProgressBar,
    MatProgressSpinner,
    MatRadioButton,
    MatRadioGroup,
    MatRipple,
    MatSelect,
    MatSlideToggle,
    MatSuffix,
    MatTab,
    MatTabContent,
    MatTabGroup,
    MatTabLabel,
    MatToolbar,
    MatToolbarRow,
    MatTooltip,
  ];
};
