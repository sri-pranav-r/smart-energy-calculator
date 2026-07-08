#include <stdio.h>
#include <stdlib.h>
#include <string.h>

double predictDifference(double years[], double diffs[], int n)
{
    double sumX = 0;
    double sumY = 0;
    double sumXY = 0;
    double sumXX = 0;

    for(int i = 0; i < n; i++)
    {
        sumX += years[i];
        sumY += diffs[i];
        sumXY += years[i] * diffs[i];
        sumXX += years[i] * years[i];
    }

    double m =
    (
        n * sumXY -
        sumX * sumY
    )
    /
    (
        n * sumXX -
        sumX * sumX
    );

    double b =
    (
        sumY -
        m * sumX
    ) / n;

    return (m * 2026) + b;
}

int main()
{
    FILE *fp;
    FILE *out;

    fp = fopen("input.txt", "r");

    if(fp == NULL)
    {
        printf("Input file not found");
        return 1;
    }

    out = fopen("output.txt", "w");

    double currentTemp;

    char word[100];

    fscanf(
        fp,
        "%s %lf",
        word,
        &currentTemp
    );

    fscanf(
        fp,
        "%s",
        word
    );

    double years[10];
    double diffs[10];

    int diffCount = 0;

    while(1)
    {
        fscanf(fp, "%s", word);

        if(strcmp(word, "APPLIANCES") == 0)
        {
            break;
        }

        years[diffCount] =
        atof(word);

        fscanf(
            fp,
            "%lf",
            &diffs[diffCount]
        );

        diffCount++;
    }

    double predictedDiff =
    predictDifference(
        years,
        diffs,
        diffCount
    );

    double predictedTemp =
    currentTemp +
    predictedDiff;

    char name[50];

    double power;
    double hours;
    double energy;

    double totalEnergy = 0;

    while(
        fscanf(
            fp,
            "%s %lf %lf",
            name,
            &power,
            &hours
        ) == 3
    )
    {
        energy =
        (power * hours)
        /
        1000.0;

        double tempChange =
        predictedTemp -
        currentTemp;

        if(strcmp(name, "ac") == 0)
        {
            energy *=
            (
                1 +
                (0.05 * tempChange)
            );
        }

        else if(
            strcmp(name, "cooler") == 0
        )
        {
            energy *=
            (
                1 +
                (0.04 * tempChange)
            );
        }

        else if(
            strcmp(name, "fan") == 0
        )
        {
            energy *=
            (
                1 +
                (0.02 * tempChange)
            );
        }

        else if(
            strcmp(name, "fridge") == 0
        )
        {
            energy *=
            (
                1 +
                (0.01 * tempChange)
            );
        }

        else if(
            strcmp(name, "geyser") == 0
        )
        {
            energy *=
            (
                1 -
                (0.03 * tempChange)
            );
        }

        totalEnergy += energy;
    }

    double monthlyEnergy =
    totalEnergy * 30;

    double bill =
    monthlyEnergy * 8;

    double efficiency;

    if(totalEnergy < 5)
        efficiency = 95;

    else if(totalEnergy < 10)
        efficiency = 75;

    else
        efficiency = 50;

    fprintf(
        out,
        "=========== AI ENERGY REPORT ===========\n\n"
    );

    fprintf(
        out,
        "Predicted Bill : Rs %.2f\n",
        bill
    );

    fprintf(
        out,
        "Predicted Daily Energy : %.2f kWh\n",
        totalEnergy
    );

    fprintf(
        out,
        "Predicted Monthly Energy : %.2f kWh\n",
        monthlyEnergy
    );

    fprintf(
        out,
        "Efficiency Score : %.0f%%\n\n",
        efficiency
    );

    fprintf(
        out,
        "=========== WEATHER CONTEXT ===========\n\n"
    );

    fprintf(
        out,
        "Current Temperature : %.2f C\n",
        currentTemp
    );

    fprintf(
        out,
        "Predicted Temperature : %.2f C\n",
        predictedTemp
    );

    fprintf(
        out,
        "Temperature Change : %.2f C\n",
        predictedDiff
    );

    fclose(fp);
    fclose(out);

    return 0;
}
