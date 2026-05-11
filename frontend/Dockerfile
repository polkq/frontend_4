FROM nginx:1.27-alpine

COPY ./frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY ./frontend/index.html /usr/share/nginx/html/index.html
COPY ./frontend/practice20.html /usr/share/nginx/html/practice20.html

EXPOSE 80
