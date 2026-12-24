drop database if exists movies;
create database moviesdb;

use moviesdb;

create table movie (
    id binary(16) primary key default (uuid_to_bin(uuid())),
    title varchar(255) not null,
    year int not null,
    director varchar(255) not null,
    duration int not null,
    poster text,
    rate decimal(2,1) not null
);