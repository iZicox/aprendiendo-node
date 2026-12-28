drop database if exists moviesdb;

create database moviesdb;

use moviesdb;

create table movies(
  id binary(16) primary key default(uuid_to_bin(uuid())),
  title varchar(255) not null,
  year int not null,
  director varchar(255) not null,
  duration int not null,
  poster text,
  rate decimal(2, 1) unsigned not null  
);

create table genre(
    id int auto_increment primary key,
    name varchar(255) not null unique
);

create table movie_genre(
    movie_id binary(16),
    genre_id int,
    primary key (movie_id, genre_id),
    foreign key (movie_id) references movies(id),
    foreign key (genre_id) references genre(id)
);

-- Géneros
insert into genre (name) values
  ('Action'),
  ('Adventure'),
  ('Sci-Fi'),
  ('Crime'),
  ('Drama'),
  ('Romance'),
  ('Biography'),
  ('Fantasy');

-- Películas
insert into movies (id, title, year, director, duration, poster, rate) values
  (uuid_to_bin('5ad1a235-0d9c-410a-b32b-220d91689a08'), 'Inception', 2010, 'Christopher Nolan', 148,
   'https://m.media-amazon.com/images/I/91Rc8cAmnAL._AC_UF1000,1000_QL80_.jpg', 8.8),
  (uuid_to_bin('241bf55d-b649-4109-af7c-0e6890ded3fc'), 'Pulp Fiction', 1994, 'Quentin Tarantino', 154,
   'https://www.themoviedb.org/t/p/original/vQWk5YBFWF4bZaofAbv0tShwBvQ.jpg', 8.9),
  (uuid_to_bin('9e6106f0-848b-4810-a11a-3d832a5610f9'), 'Forrest Gump', 1994, 'Robert Zemeckis', 142,
   'https://i.ebayimg.com/images/g/qR8AAOSwkvRZzuMD/s-l1600.jpg', 8.8),
  (uuid_to_bin('7e3fd5ab-60ff-4ae2-92b6-9597f0308d10'), 'Gladiator', 2000, 'Ridley Scott', 155,
   'https://upload.wikimedia.org/wikipedia/en/f/fb/Gladiator_%282000_film_poster%29.png', 8.5),
  (uuid_to_bin('c906673b-3948-4402-ac7f-73ac3a9e3105'), 'The Matrix', 1999, 'Lana Wachowski', 136,
   'https://i.ebayimg.com/images/g/QFQAAOSwAQpfjaA6/s-l1200.jpg', 8.7),
  (uuid_to_bin('b6e03689-cccd-478e-8565-d92f40813b13'), 'Interstellar', 2014, 'Christopher Nolan', 169,
   'https://m.media-amazon.com/images/I/91obuWzA3XL._AC_UF1000,1000_QL80_.jpg', 8.6),
  (uuid_to_bin('aa391090-b938-42eb-b520-86ea0aa3917b'), 'The Lord of the Rings: The Return of the King', 2003, 'Peter Jackson', 201,
   'https://i.ebayimg.com/images/g/0hoAAOSwe7peaMLW/s-l1600.jpg', 8.9),
  (uuid_to_bin('ccf36f2e-8566-47f7-912d-9f4647250bc7'), 'Titanic', 1997, 'James Cameron', 195,
   'https://i.pinimg.com/originals/42/42/65/4242658e6f1b0d6322a4a93e0383108b.png', 7.8),
  (uuid_to_bin('8fb17ae1-bdfe-45e5-a871-4772d7e526b8'), 'The Social Network', 2010, 'David Fincher', 120,
   'https://i.pinimg.com/originals/7e/37/b9/7e37b994b613e94cba64f307b1983e39.jpg', 7.7),
  (uuid_to_bin('6a360a18-c645-4b47-9a7b-2a71babbf3e0'), 'Avatar', 2009, 'James Cameron', 162,
   'https://i.etsystatic.com/35681979/r/il/dfe3ba/3957859451/il_fullxfull.3957859451_h27r.jpg', 7.8),
  (uuid_to_bin('08f99a67-3207-43e7-992a-1fdeaa06f29d'), 'Scarface', 1983, 'Brian De Palma', 170,
   'https://upload.wikimedia.org/wikipedia/en/7/71/Scarface_-_1983_film.jpg', 8.3),
  (uuid_to_bin('f1cfa4e8-f266-414f-b3b1-5ad974f4a056'), 'Star Wars: Episode IV - A New Hope', 1977, 'George Lucas', 121,
   'https://upload.wikimedia.org/wikipedia/en/8/87/StarWarsMoviePoster1977.jpg', 8);

-- Relación película - género
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('5ad1a235-0d9c-410a-b32b-220d91689a08'), id from genre where name in ('Action', 'Adventure', 'Sci-Fi');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('241bf55d-b649-4109-af7c-0e6890ded3fc'), id from genre where name in ('Crime', 'Drama');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('9e6106f0-848b-4810-a11a-3d832a5610f9'), id from genre where name in ('Drama', 'Romance');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('7e3fd5ab-60ff-4ae2-92b6-9597f0308d10'), id from genre where name in ('Action', 'Adventure', 'Drama');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('c906673b-3948-4402-ac7f-73ac3a9e3105'), id from genre where name in ('Action', 'Sci-Fi');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('b6e03689-cccd-478e-8565-d92f40813b13'), id from genre where name in ('Adventure', 'Drama', 'Sci-Fi');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('aa391090-b938-42eb-b520-86ea0aa3917b'), id from genre where name in ('Action', 'Adventure', 'Drama');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('ccf36f2e-8566-47f7-912d-9f4647250bc7'), id from genre where name in ('Drama', 'Romance');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('8fb17ae1-bdfe-45e5-a871-4772d7e526b8'), id from genre where name in ('Biography', 'Drama');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('6a360a18-c645-4b47-9a7b-2a71babbf3e0'), id from genre where name in ('Action', 'Adventure', 'Fantasy');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('08f99a67-3207-43e7-992a-1fdeaa06f29d'), id from genre where name in ('Crime', 'Drama');
insert into movie_genre (movie_id, genre_id)
  select uuid_to_bin('f1cfa4e8-f266-414f-b3b1-5ad974f4a056'), id from genre where name in ('Action', 'Drama');
