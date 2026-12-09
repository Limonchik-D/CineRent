using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CineRent.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialSchemaWithTmdbAndPlayback : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BackdropUrl",
                table: "Movies",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ImdbId",
                table: "Movies",
                type: "TEXT",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MediaType",
                table: "Movies",
                type: "TEXT",
                maxLength: 16,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateOnly>(
                name: "ReleaseDate",
                table: "Movies",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "SeasonsCount",
                table: "Movies",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TmdbId",
                table: "Movies",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_PaymentTransactions_ExternalTxId",
                table: "PaymentTransactions",
                column: "ExternalTxId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Movies_TmdbId_MediaType",
                table: "Movies",
                columns: new[] { "TmdbId", "MediaType" },
                unique: true,
                filter: "[TmdbId] IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_PaymentTransactions_ExternalTxId",
                table: "PaymentTransactions");

            migrationBuilder.DropIndex(
                name: "IX_Movies_TmdbId_MediaType",
                table: "Movies");

            migrationBuilder.DropColumn(
                name: "BackdropUrl",
                table: "Movies");

            migrationBuilder.DropColumn(
                name: "ImdbId",
                table: "Movies");

            migrationBuilder.DropColumn(
                name: "MediaType",
                table: "Movies");

            migrationBuilder.DropColumn(
                name: "ReleaseDate",
                table: "Movies");

            migrationBuilder.DropColumn(
                name: "SeasonsCount",
                table: "Movies");

            migrationBuilder.DropColumn(
                name: "TmdbId",
                table: "Movies");
        }
    }
}
