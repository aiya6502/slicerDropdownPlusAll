import "core-js/stable";
import "./../style/visual.less";
import powerbi from "powerbi-visuals-api";
import { IBasicFilter, FilterType } from "powerbi-models";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;
import DataView = powerbi.DataView;
import PrimitiveValue = powerbi.PrimitiveValue;

import FormattingModel = powerbi.visuals.FormattingModel;
import FormattingCard = powerbi.visuals.FormattingCard;
import FormattingGroup = powerbi.visuals.FormattingGroup;
import FormattingSlice = powerbi.visuals.FormattingSlice;

interface slicerDropdownPlusAllDataPoint {
    category: string;
    value: PrimitiveValue;
    isSelected: boolean;
    isFiltered?: boolean;
}

interface ValueLabelSettings {
    fontFamily: string;
    fontSize: number;
    fontColor: string;
    fontWeight: string;
    allOptionText: string;
}

export class slicerDropdownPlusAll implements IVisual {
    private target: HTMLElement;
    private dataPoints: slicerDropdownPlusAllDataPoint[] = [];
    private allDataPoints: slicerDropdownPlusAllDataPoint[] = [];
    private selectedValue: string = "All";
    private host: IVisualHost;
    
    private basicFilter: IBasicFilter;
    private columnName: string;
    private tableName: string;
    
    private valueLabelSettings: ValueLabelSettings = {
        fontFamily: "Segoe UI",
        fontSize: 10,
        fontColor: "#333333",
        fontWeight: "normal",
        allOptionText: "All"
    };

    constructor(options: VisualConstructorOptions) {
        this.target = options.element;
        this.host = options.host;

        this.target.style.fontFamily = "Segoe UI";
        this.target.style.fontSize = "10px";
        this.target.style.fontWeight = "normal";
        this.target.style.padding = "0px";
        this.target.style.margin = "0px";
        this.target.style.boxSizing = "border-box";
    }

    public update(options: VisualUpdateOptions) {
        if (!options.dataViews || !options.dataViews[0]) {
            this.clearVisual();
            return;
        }

        const dataView = options.dataViews[0];
        const objects = dataView.metadata.objects;

        this.valueLabelSettings = {
            fontFamily: (objects?.valueLabels?.fontFamily as string) ?? "Segoe UI",
            fontSize: (objects?.valueLabels?.fontSize as number) ?? 10,
            fontColor: (objects?.valueLabels?.fontColor as any)?.solid?.color ?? "#333333",
            fontWeight: (objects?.valueLabels?.fontWeight as string) ?? "normal",
            allOptionText: (objects?.valueLabels?.allOptionText as string) ?? "All"
        };

        this.extractDataViewMetadata(dataView);

        const { availableDataPoints, allDataPoints } = this.transformData(dataView);
        this.dataPoints = availableDataPoints;
        this.allDataPoints = allDataPoints;

        this.validateCurrentSelection();

        this.render();
    }

    private extractDataViewMetadata(dataView: DataView) {
        if (dataView.categorical?.categories?.length) {
            const category = dataView.categorical.categories[0];
            this.columnName = category.source.displayName;
            
            this.tableName = category.source.queryName?.split('.')[0] || "Table";
            
            if (category.source.expr && (category.source.expr as any).source?.entity) {
                this.tableName = (category.source.expr as any).source.entity;
            }
        }
    }

    private transformData(dataView: DataView): { 
        availableDataPoints: slicerDropdownPlusAllDataPoint[], 
        allDataPoints: slicerDropdownPlusAllDataPoint[] 
    } {
        const availableDataPoints: slicerDropdownPlusAllDataPoint[] = [];
        const allDataPoints: slicerDropdownPlusAllDataPoint[] = [];

        if (!dataView.categorical?.categories?.length) {
            return { availableDataPoints, allDataPoints };
        }

        const category = dataView.categorical.categories[0];
        const values = category.values;
        const uniqueAvailableValues = new Set<string>();

        for (let i = 0; i < values.length; i++) {
            const value = values[i];
            const stringValue = value ? value.toString() : "";

            if (!uniqueAvailableValues.has(stringValue)) {
                uniqueAvailableValues.add(stringValue);

                availableDataPoints.push({
                    category: stringValue,
                    value: value,
                    isSelected: false,
                    isFiltered: false
                });
            }
        }

        if (this.allDataPoints.length === 0) {
            allDataPoints.push(...availableDataPoints.map(dp => ({ ...dp })));
        } else {
            allDataPoints.push(...this.allDataPoints);
            
            allDataPoints.forEach(allDp => {
                allDp.isFiltered = !availableDataPoints.some(availDp => 
                    availDp.category === allDp.category
                );
            });
        }

        return { availableDataPoints, allDataPoints };
    }

    private validateCurrentSelection() {
        if (this.selectedValue !== "All") {
            const isStillAvailable = this.dataPoints.some(dp => dp.category === this.selectedValue);
            if (!isStillAvailable) {
                this.selectedValue = "All";
                this.clearFilter();
            }
        }
    }

    private render() {
        this.clearTarget();

        const container = document.createElement("div");
        container.className = "dropdown-slicer-container";
        container.style.width = "100%";
        container.style.padding = "4px 0";

        const dropdown = document.createElement("select");
        dropdown.className = "dropdown-slicer-select";
        this.applyDropdownStyles(dropdown);

        const allOption = document.createElement("option");
        allOption.value = "All";
        allOption.textContent = this.valueLabelSettings.allOptionText;
        dropdown.appendChild(allOption);

        this.dataPoints.forEach(dataPoint => {
            const option = document.createElement("option");
            option.value = dataPoint.category;
            option.textContent = dataPoint.category;
            dropdown.appendChild(option);
        });

        if (this.selectedValue !== "All" && 
            !this.dataPoints.some(dp => dp.category === this.selectedValue)) {
            const option = document.createElement("option");
            option.value = this.selectedValue;
            option.textContent = `${this.selectedValue} (not available)`;
            option.style.fontStyle = "italic";
            option.style.color = "#999999";
            option.disabled = true;
            dropdown.appendChild(option);
        }

        dropdown.value = this.selectedValue;

        dropdown.addEventListener("change", () => {
            const selected = dropdown.value;
            this.onDropdownChange(selected);
        });

        container.appendChild(dropdown);
        this.target.appendChild(container);
    }

    private applyDropdownStyles(element: HTMLSelectElement) {
        element.style.width = "100%";
        element.style.height = "24px";
        element.style.fontSize = `${this.valueLabelSettings.fontSize}px`;
        element.style.fontFamily = this.valueLabelSettings.fontFamily;
        element.style.fontWeight = this.valueLabelSettings.fontWeight;
        element.style.color = this.valueLabelSettings.fontColor;
        element.style.backgroundColor = "#fff";
        element.style.border = "1px solid #d0d0d0";
        element.style.borderRadius = "0px";
        element.style.boxSizing = "border-box";
        element.style.cursor = "pointer";
        element.style.outline = "none";
        element.style.padding = "0 30px 0 6px";
        element.style.lineHeight = "20px";
        element.style.appearance = "none";
        element.style.backgroundRepeat = "no-repeat";
        element.style.backgroundPosition = "right 4px center";
        element.style.backgroundSize = "16px 12px";
        element.style.backgroundImage = `url("data:image/svg+xml,%3Csvg width='16' height='12' viewBox='0 0 16 12' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M2 4L8 11L14 4' stroke='%23605E5C' stroke-width='1'/%3E%3C/svg%3E")`;
    }

    private onDropdownChange(value: string) {
        this.selectedValue = value;
        
        if (value === "All") {
            this.clearFilter();
        } else {
            this.applyFilter([value]);
        }

        this.updateDataPointSelections(value);
        this.render();
    }

    private applyFilter(values: string[]) {
        if (!this.columnName || !this.tableName) {
            console.warn("Table or column name not available for filtering");
            return;
        }

        this.basicFilter = {
            $schema: "https://powerbi.com/product/schema#basic",
            target: {
                table: this.tableName,
                column: this.columnName
            },
            operator: "In",
            values: values,
            filterType: FilterType.Basic
        };

        this.host.applyJsonFilter(
            this.basicFilter, 
            "general", 
            "filter", 
            powerbi.FilterAction.merge
        );
    }

    private clearFilter() {
        if (this.basicFilter) {
            this.host.applyJsonFilter(
                this.basicFilter, 
                "general", 
                "filter", 
                powerbi.FilterAction.remove
            );
        }
    }

    private updateDataPointSelections(selectedValue: string) {
        this.dataPoints.forEach(dataPoint => {
            dataPoint.isSelected = (selectedValue === "All") || (dataPoint.category === selectedValue);
        });
    }

    private clearTarget() {
        while (this.target.firstChild) {
            this.target.removeChild(this.target.firstChild);
        }
    }

    private clearVisual() {
        this.clearTarget();
        this.dataPoints = [];
        this.selectedValue = "All";
        this.clearFilter();
    }

    public getFormattingModel(): FormattingModel {
        const formattingModel: FormattingModel = {
            cards: []
        };

        const valueLabelsCard: FormattingCard = {
            displayName: "Value Labels",
            uid: "valueLabelsCard",
            groups: []
        };

        const valueLabelsGroup: FormattingGroup = {
            displayName: "Font Settings",
            uid: "valueLabelsFontGroup",
            slices: []
        };

        const fontFamilySlice: FormattingSlice = {
            displayName: "Font Family",
            uid: "valueLabelsFontFamily",
            control: {
                type: powerbi.visuals.FormattingComponent.FontPicker,
                properties: {
                    descriptor: {
                        objectName: "valueLabels",
                        propertyName: "fontFamily"
                    },
                    value: this.valueLabelSettings.fontFamily
                }
            }
        };

        const fontSizeSlice: FormattingSlice = {
            displayName: "Font Size",
            uid: "valueLabelsFontSize",
            control: {
                type: powerbi.visuals.FormattingComponent.NumUpDown,
                properties: {
                    descriptor: {
                        objectName: "valueLabels",
                        propertyName: "fontSize"
                    },
                    value: this.valueLabelSettings.fontSize
                }
            }
        };

        const fontColorSlice: FormattingSlice = {
            displayName: "Font Color",
            uid: "valueLabelsFontColor",
            control: {
                type: powerbi.visuals.FormattingComponent.ColorPicker,
                properties: {
                    descriptor: {
                        objectName: "valueLabels",
                        propertyName: "fontColor"
                    },
                    value: { value: this.valueLabelSettings.fontColor }
                }
            }
        };

        const fontWeightSlice: FormattingSlice = {
            displayName: "Font Weight",
            uid: "valueLabelsFontWeight",
            control: {
                type: powerbi.visuals.FormattingComponent.Dropdown,
                properties: {
                    descriptor: {
                        objectName: "valueLabels",
                        propertyName: "fontWeight"
                    },
                    value: this.valueLabelSettings.fontWeight
                }
            }
        };

        const allOptionTextSlice: FormattingSlice = {
            displayName: "All Option Text",
            uid: "allOptionText",
            control: {
                type: powerbi.visuals.FormattingComponent.TextInput,
                properties: {
                    descriptor: {
                        objectName: "valueLabels",
                        propertyName: "allOptionText"
                    },
                    value: this.valueLabelSettings.allOptionText,
                    placeholder: "Enter text for 'All' option"
                }
            }
        };

        valueLabelsGroup.slices.push(fontFamilySlice, fontSizeSlice, fontColorSlice, fontWeightSlice, allOptionTextSlice);
        valueLabelsCard.groups.push(valueLabelsGroup);

        formattingModel.cards.push(valueLabelsCard);
        return formattingModel;
    }
}